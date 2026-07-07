import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { randomUUID } from 'node:crypto'
import { OpenAIChatModel, type OpenAIChatContext } from '@ruixutong.manee/agent-framework'
import type { Cookie } from 'playwright'
import type { AgentConfig, AnalysisRequest, QueuedTaskState, TaskEvent, TaskEventPatch, WorkspaceState } from '../src/shared/types'
import {
  XiaohongshuAgent,
  cloneWorkingState,
  createEmptyWorkingState,
  selectedImages,
  selectedNotes,
  type AgentWorkingState,
} from './xhs-agent.js'
import { XhsTool } from './xhs-sdk/index.js'

/** 主进程持久化敏感值时使用的加解密适配器。 */
export interface SecretCodec {
  available(): boolean
  encrypt(value: string): string | undefined
  decrypt(value: string): string | undefined
}

/** 任务配置快照的持久化形态，不包含明文 API Key。 */
interface PersistedConfigSnapshot extends Omit<AgentConfig, 'apiKey'> {
  encryptedApiKey?: string
}

/** 创建配置快照后的持久化结果和安全存储 warning。 */
interface PersistedConfigSnapshotResult {
  config: PersistedConfigSnapshot
  warnings: string[]
}

/** 小红书 cookie 持久化决策，调用方据此写入、清理或提示用户。 */
interface PersistedCookieSnapshotResult {
  encryptedXhsCookies?: string
  shouldClear: boolean
  shouldWarn: boolean
}

/** 已进入 workspace 队列的任务请求，携带提交时的配置快照。 */
interface PersistedQueuedRequest {
  taskId: string
  query: string
  createdAt: string
  config: PersistedConfigSnapshot
}

/** 已完成并提交到稳定历史中的 Agent 状态。 */
interface CommittedWorkspaceState {
  timeline: TaskEvent[]
  workingState: AgentWorkingState
  context: OpenAIChatContext[]
  history: OpenAIChatContext[]
}

/** workspace 持久化文件的当前版本结构。 */
interface PersistedWorkspaceStateV1 {
  version: 1
  committed: CommittedWorkspaceState
  runtime: {
    interruptedTimeline: TaskEvent[]
    activeRequest?: PersistedQueuedRequest
    queuedRequests: PersistedQueuedRequest[]
  }
  encryptedXhsCookies?: string
}

/** 创建 workspace service 所需的运行时依赖。 */
interface WorkspaceServiceOptions {
  statePath: string
  secrets: SecretCodec
  onState: (state: WorkspaceState) => void
}

/** 串行管理分析任务、workspace 快照、Agent 生命周期和安全持久化。 */
export class WorkspaceService {
  #statePath: string
  #secrets: SecretCodec
  #onState: (state: WorkspaceState) => void
  #state: PersistedWorkspaceStateV1
  #xhsTool: XhsTool
  #volatileApiKeys = new Map<string, string>()
  #activeWorkingState: AgentWorkingState | undefined
  #executing = false
  #saveChain: Promise<void> = Promise.resolve()
  #reportedUnsafeStorage = false

  /** 构造函数只接收已加载状态和已初始化工具，外部通过 `create` 进入。 */
  private constructor(
    options: WorkspaceServiceOptions,
    state: PersistedWorkspaceStateV1,
    xhsTool: XhsTool,
  ) {
    this.#statePath = options.statePath
    this.#secrets = options.secrets
    this.#onState = options.onState
    this.#state = state
    this.#xhsTool = xhsTool
  }

  /** 从磁盘恢复 workspace，并在存在中断任务时安排自动重试。 */
  static async create(options: WorkspaceServiceOptions): Promise<WorkspaceService> {
    const state = await loadState(options.statePath)
    const cookies = readCookies(state.encryptedXhsCookies, options.secrets)
    const service = new WorkspaceService(
      options,
      state,
      new XhsTool({
        browser: { headless: false, env: process.env },
        initialCookies: cookies,
      }),
    )

    if (state.runtime.activeRequest) {
      // 重启后旧二维码已不可继续使用，先过期再追加重试提示。
      service.#expirePendingLoginQrEvents()
      service.#appendRuntimeEvent(
        state.runtime.activeRequest.taskId,
        'system',
        '上次任务在运行中中断，正在从最近一次完成状态自动重试。',
        'retrying',
      )
      await service.#save()
    }

    queueMicrotask(() => {
      // 让 create 先返回 service，再异步恢复或继续队列执行。
      void service.#drainQueue()
    })
    return service
  }

  /** 只要存在运行中或排队任务，就禁止修改 Agent 配置。 */
  isConfigLocked(): boolean {
    return Boolean(this.#state.runtime.activeRequest || this.#state.runtime.queuedRequests.length > 0)
  }

  /** 生成渲染层可直接展示的 workspace 快照。 */
  getSnapshot(): WorkspaceState {
    // 运行中优先展示活跃 working state，任务未运行时展示最近已提交结果。
    const displayState = this.#activeWorkingState ?? this.#state.committed.workingState
    return {
      messages: [...this.#state.committed.timeline, ...this.#state.runtime.interruptedTimeline],
      notes: selectedNotes(displayState),
      images: selectedImages(displayState),
      queue: this.#queueSnapshot(),
      isRunning: Boolean(this.#state.runtime.activeRequest),
      configLocked: this.isConfigLocked(),
    }
  }

  /** 将一次用户分析请求入队，并保存提交时的配置或继承队列中的配置。 */
  async enqueueAnalysis(request: AnalysisRequest, warnings: string[] = []): Promise<{ taskId: string }> {
    const query = request.query.trim()
    if (!query) throw new Error('请输入分析需求。')

    const taskId = randomUUID()
    const inherited = this.#state.runtime.activeRequest ?? this.#state.runtime.queuedRequests[0]
    // 队列非空时后续任务继承首个任务配置，避免排队期间配置漂移。
    const snapshot = inherited
      ? { config: inherited.config, warnings: [] }
      : persistConfigSnapshot(request.config, this.#secrets)
    const config = snapshot.config
    const queued: PersistedQueuedRequest = {
      taskId,
      query,
      createdAt: new Date().toISOString(),
      config: structuredClone(config),
    }

    if (inherited) {
      // API Key 可能只在内存中，继承配置时也要继承对应的临时密钥。
      const inheritedKey = this.#volatileApiKeys.get(inherited.taskId)
      if (inheritedKey) this.#volatileApiKeys.set(taskId, inheritedKey)
    } else if (request.config.apiKey) {
      this.#volatileApiKeys.set(taskId, request.config.apiKey)
    }

    this.#state.runtime.queuedRequests.push(queued)
    this.#appendRuntimeEvent(taskId, 'user', query, 'queued')
    // 主进程和 workspace 快照各自产生的 warning 去重后写入同一任务时间线。
    for (const warning of uniqueWarnings([...warnings, ...snapshot.warnings])) {
      this.#appendRuntimeEvent(taskId, 'system', warning, 'warning')
    }
    await this.#save()
    this.#notify()
    void this.#drainQueue()
    return { taskId }
  }

  /** 串行消费 active 和 queued 请求，确保同一时间只有一个 Agent 在运行。 */
  async #drainQueue(): Promise<void> {
    if (this.#executing) return
    this.#executing = true

    try {
      while (this.#state.runtime.activeRequest || this.#state.runtime.queuedRequests.length > 0) {
        if (!this.#state.runtime.activeRequest) {
          const next = this.#state.runtime.queuedRequests.shift()
          if (!next) break
          // 从 queued 切到 active 后立刻保存，应用崩溃时可恢复该任务。
          this.#state.runtime.activeRequest = next
          this.#appendRuntimeEvent(next.taskId, 'system', '任务开始执行。', 'running')
          await this.#save()
          this.#notify()
        }

        const active = this.#state.runtime.activeRequest
        if (!active) continue
        await this.#executeTask(active)
      }
    } finally {
      this.#executing = false
      this.#notify()
    }
  }

  /** 执行单个队列任务，并在成功时提交上下文和 working state。 */
  async #executeTask(request: PersistedQueuedRequest): Promise<void> {
    // 任务运行中的结果先写入活跃 working state，成功完成后再提交到稳定历史。
    this.#activeWorkingState = cloneWorkingState(this.#state.committed.workingState)
    this.#notify()

    try {
      const config = this.#materializeConfig(request)
      if (!config.apiKey.trim()) {
        throw new Error('当前任务没有可用的方舟 API Key，请在空闲后重新配置并发送任务。')
      }

      const model = new OpenAIChatModel({
        apiKey: config.apiKey,
        baseURL: config.baseUrl,
        model: config.model,
        defaultParams: {
          temperature: config.temperature,
        },
      })
      const agent = new XiaohongshuAgent({
        llm: model,
        initContext: this.#state.committed.context,
        initRawContext: this.#state.committed.history,
        maxIterations: 30,
        systemPrompts: [
          config.systemPrompt,
          [
            '你正在桌面小红书分析工作台中工作。',
            '读取任何小红书数据前必须先确认登录状态；若未登录，调用 xhs-login 展示二维码并调用 xhs-wait-for-login 等待完成。',
            '只可使用搜索或列表结果中的 feedId 读取详情或作者主页，不要编造 id 或安全令牌。',
            '详情工具只返回页面首屏已存在评论，不能要求额外加载或展开评论。',
            '挑选出适合用户需求的笔记和图片后，主动调用 update-results 更新右侧展示区域。',
            '完成分析后输出简洁结论并单独调用 end-agent。',
          ].join('\n'),
        ],
        xhsTool: this.#xhsTool,
        taskId: request.taskId,
        maxNotes: config.maxNotes,
        workingState: this.#activeWorkingState,
        emit: (event) => {
          this.#state.runtime.interruptedTimeline.push(event)
          // Agent 事件即时持久化，应用退出后可以展示失败前的完整过程。
          void this.#save()
          this.#notify()
        },
        patchEvent: (eventId, patch) => {
          this.#patchRuntimeEvent(eventId, patch)
          void this.#save()
          this.#notify()
        },
        expirePendingLoginQrEvents: () => {
          this.#expirePendingLoginQrEvents()
          void this.#save()
          this.#notify()
        },
        onWorkingStateChanged: () => this.#notify(),
        persistCookies: (cookies) => this.#persistCookies(cookies, request.taskId),
      })

      agent.init()
      await agent.agent(request.query)
      this.#expirePendingLoginQrEvents()

      // 只有 Agent 正常结束后才把 runtime timeline 合并到 committed 历史。
      this.#state.committed = {
        timeline: [...this.#state.committed.timeline, ...this.#state.runtime.interruptedTimeline],
        workingState: cloneWorkingState(this.#activeWorkingState),
        context: [...agent.getContext()],
        history: [...agent.getHistory()],
      }
      this.#state.runtime.interruptedTimeline = []
    } catch (error) {
      this.#appendRuntimeEvent(
        request.taskId,
        'system',
        `任务执行失败：${toErrorMessage(error)}`,
        'failed',
      )
    } finally {
      // 不论成功或失败，当前任务都要释放 active 状态，让后续队列继续推进。
      this.#volatileApiKeys.delete(request.taskId)
      this.#state.runtime.activeRequest = undefined
      this.#activeWorkingState = undefined
      await this.#save()
      this.#notify()
    }
  }

  /** 将持久化配置快照还原为 Agent 运行配置。 */
  #materializeConfig(request: PersistedQueuedRequest): AgentConfig {
    return {
      ...request.config,
      apiKey:
        this.#volatileApiKeys.get(request.taskId) ??
        (request.config.encryptedApiKey
          ? (this.#secrets.decrypt(request.config.encryptedApiKey) ?? '')
          : ''),
    }
  }

  /** 保存或清理小红书 cookie，安全存储不可用时只提示一次。 */
  async #persistCookies(cookies: Cookie[], taskId: string): Promise<void> {
    if (cookies.length === 0) {
      delete this.#state.encryptedXhsCookies
      await this.#save()
      return
    }

    const persistence = persistCookieSnapshot(cookies, this.#secrets)
    if (persistence.shouldClear) {
      // 不能加密时清理落盘 cookie，避免把登录态以明文形式持久化。
      delete this.#state.encryptedXhsCookies
    }
    if (persistence.encryptedXhsCookies) {
      this.#state.encryptedXhsCookies = persistence.encryptedXhsCookies
    }
    if (persistence.shouldWarn && !this.#reportedUnsafeStorage) {
      this.#reportedUnsafeStorage = true
      this.#appendRuntimeEvent(
        taskId,
        'system',
        '系统安全存储不可用：本次会话可继续使用，但重启后需要重新登录小红书。',
        'warning',
      )
    }
    await this.#save()
  }

  /** 将 active 与 queued 请求整理成渲染层队列摘要。 */
  #queueSnapshot(): QueuedTaskState[] {
    const active = this.#state.runtime.activeRequest
    return [
      ...(active
        ? [
            {
              taskId: active.taskId,
              query: active.query,
              status: 'running' as const,
              createdAt: active.createdAt,
            },
          ]
        : []),
      ...this.#state.runtime.queuedRequests.map((request) => ({
        taskId: request.taskId,
        query: request.query,
        status: 'queued' as const,
        createdAt: request.createdAt,
      })),
    ]
  }

  /** 追加一条运行期系统或用户事件，等待后续保存和广播。 */
  #appendRuntimeEvent(
    taskId: string,
    role: TaskEvent['role'],
    text: string,
    status: TaskEvent['status'],
  ): void {
    this.#state.runtime.interruptedTimeline.push({
      eventId: randomUUID(),
      taskId,
      role,
      text,
      status,
      timestamp: formatTimestamp(),
    })
  }

  /** 按 eventId 更新运行期事件，用于二维码状态等局部变化。 */
  #patchRuntimeEvent(eventId: string, patch: TaskEventPatch): void {
    this.#state.runtime.interruptedTimeline = patchTaskEvents(this.#state.runtime.interruptedTimeline, eventId, patch)
  }

  /** 让所有仍在等待或已扫码的二维码事件过期，避免重启后展示不可用二维码。 */
  #expirePendingLoginQrEvents(): void {
    this.#state.committed.timeline = expirePendingLoginQrEvents(this.#state.committed.timeline)
    this.#state.runtime.interruptedTimeline = expirePendingLoginQrEvents(this.#state.runtime.interruptedTimeline)
  }

  /** 将最新 workspace 快照广播给渲染层。 */
  #notify(): void {
    this.#onState(this.getSnapshot())
  }

  /** 串行化写入 workspace 文件，避免并发事件覆盖彼此。 */
  #save(): Promise<void> {
    this.#saveChain = this.#saveChain.then(() => writeState(this.#statePath, this.#state))
    return this.#saveChain
  }
}

/** 创建一个没有历史消息、候选结果和运行队列的 workspace 初始状态。 */
function createInitialState(): PersistedWorkspaceStateV1 {
  return {
    version: 1,
    committed: {
      timeline: [],
      workingState: createEmptyWorkingState(),
      context: [],
      history: [],
    },
    runtime: {
      interruptedTimeline: [],
      queuedRequests: [],
    },
  }
}

/** 从磁盘读取 workspace，缺失或损坏时退回干净状态。 */
async function loadState(statePath: string): Promise<PersistedWorkspaceStateV1> {
  try {
    const raw = await readFile(statePath, 'utf8')
    const parsed = JSON.parse(raw) as PersistedWorkspaceStateV1
    if (parsed.version === 1 && parsed.committed && parsed.runtime) {
      return parsed
    }
  } catch {
    // A missing or malformed workspace starts cleanly; config is stored separately.
  }
  return createInitialState()
}

/** 以临时文件加 rename 的方式写入 workspace，降低半写入 JSON 风险。 */
async function writeState(statePath: string, state: PersistedWorkspaceStateV1): Promise<void> {
  const temporaryPath = `${statePath}.tmp`
  await mkdir(path.dirname(statePath), { recursive: true })
  await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  await rename(temporaryPath, statePath)
}

/** 为入队任务创建可持久化配置快照，并在 API Key 无法加密时返回 warning。 */
export function persistConfigSnapshot(config: AgentConfig, secrets: SecretCodec): PersistedConfigSnapshotResult {
  const { apiKey, ...rest } = config
  const encryptedApiKey = apiKey.trim() ? secrets.encrypt(apiKey.trim()) : undefined
  const warnings =
    apiKey.trim() && !encryptedApiKey
      ? ['API Key 本次进程可用，但无法通过 Electron safeStorage 加密保存；重启后需要重新配置 API Key。']
      : []
  return {
    config: {
      ...rest,
      ...(encryptedApiKey ? { encryptedApiKey } : {}),
    },
    warnings,
  }
}

/** 为小红书 cookie 创建安全持久化决策，禁止明文保存登录态。 */
export function persistCookieSnapshot(cookies: Cookie[], secrets: SecretCodec): PersistedCookieSnapshotResult {
  if (cookies.length === 0) {
    return { shouldClear: true, shouldWarn: false }
  }

  const encryptedXhsCookies = secrets.encrypt(JSON.stringify(cookies))
  return encryptedXhsCookies
    ? { encryptedXhsCookies, shouldClear: false, shouldWarn: false }
    : { shouldClear: true, shouldWarn: true }
}

/** 去除空 warning 和重复 warning，避免同一任务出现重复系统提示。 */
function uniqueWarnings(warnings: string[]): string[] {
  return [...new Set(warnings.filter(Boolean))]
}

/** 按 eventId 合并工作台事件补丁，二维码载荷使用浅合并保留原图和标题。 */
export function patchTaskEvents(events: TaskEvent[], eventId: string, patch: TaskEventPatch): TaskEvent[] {
  return events.map((event) =>
    event.eventId === eventId
      ? {
          ...event,
          ...patch,
          xhsLoginQr:
            event.xhsLoginQr || patch.xhsLoginQr
              ? ({
                  ...event.xhsLoginQr,
                  ...patch.xhsLoginQr,
                } as TaskEvent['xhsLoginQr'])
              : undefined,
        }
      : event,
  )
}

/** 将仍处于等待中的登录二维码事件标记为过期。 */
export function expirePendingLoginQrEvents(events: TaskEvent[]): TaskEvent[] {
  return events.map((event) => {
    if (!event.xhsLoginQr || !['waiting', 'scanned'].includes(event.xhsLoginQr.status)) {
      return event
    }

    return {
      ...event,
      xhsLoginQr: {
        ...event.xhsLoginQr,
        status: 'expired',
        description: '该二维码已失效，如需登录请重新获取二维码。',
      },
    }
  })
}

/** 解密并解析持久化的小红书 cookie，失败时返回空登录态。 */
function readCookies(encrypted: string | undefined, secrets: SecretCodec): Cookie[] {
  if (!encrypted) return []
  try {
    const raw = secrets.decrypt(encrypted)
    return raw ? (JSON.parse(raw) as Cookie[]) : []
  } catch {
    return []
  }
}

/** 生成用于工作台时间线展示的本地时间。 */
function formatTimestamp(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** 将未知异常转换为可写入工作台消息的文本。 */
function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
