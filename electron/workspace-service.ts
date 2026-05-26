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

export interface SecretCodec {
  available(): boolean
  encrypt(value: string): string | undefined
  decrypt(value: string): string | undefined
}

interface PersistedConfigSnapshot extends Omit<AgentConfig, 'apiKey'> {
  encryptedApiKey?: string
}

interface PersistedConfigSnapshotResult {
  config: PersistedConfigSnapshot
  warnings: string[]
}

interface PersistedCookieSnapshotResult {
  encryptedXhsCookies?: string
  shouldClear: boolean
  shouldWarn: boolean
}

interface PersistedQueuedRequest {
  taskId: string
  query: string
  createdAt: string
  config: PersistedConfigSnapshot
}

interface CommittedWorkspaceState {
  timeline: TaskEvent[]
  workingState: AgentWorkingState
  context: OpenAIChatContext[]
  history: OpenAIChatContext[]
}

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

interface WorkspaceServiceOptions {
  statePath: string
  secrets: SecretCodec
  onState: (state: WorkspaceState) => void
}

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
      void service.#drainQueue()
    })
    return service
  }

  isConfigLocked(): boolean {
    return Boolean(this.#state.runtime.activeRequest || this.#state.runtime.queuedRequests.length > 0)
  }

  getSnapshot(): WorkspaceState {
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

  async enqueueAnalysis(request: AnalysisRequest, warnings: string[] = []): Promise<{ taskId: string }> {
    const query = request.query.trim()
    if (!query) throw new Error('请输入分析需求。')

    const taskId = randomUUID()
    const inherited = this.#state.runtime.activeRequest ?? this.#state.runtime.queuedRequests[0]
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
      const inheritedKey = this.#volatileApiKeys.get(inherited.taskId)
      if (inheritedKey) this.#volatileApiKeys.set(taskId, inheritedKey)
    } else if (request.config.apiKey) {
      this.#volatileApiKeys.set(taskId, request.config.apiKey)
    }

    this.#state.runtime.queuedRequests.push(queued)
    this.#appendRuntimeEvent(taskId, 'user', query, 'queued')
    for (const warning of uniqueWarnings([...warnings, ...snapshot.warnings])) {
      this.#appendRuntimeEvent(taskId, 'system', warning, 'warning')
    }
    await this.#save()
    this.#notify()
    void this.#drainQueue()
    return { taskId }
  }

  async #drainQueue(): Promise<void> {
    if (this.#executing) return
    this.#executing = true

    try {
      while (this.#state.runtime.activeRequest || this.#state.runtime.queuedRequests.length > 0) {
        if (!this.#state.runtime.activeRequest) {
          const next = this.#state.runtime.queuedRequests.shift()
          if (!next) break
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

  async #executeTask(request: PersistedQueuedRequest): Promise<void> {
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
      this.#volatileApiKeys.delete(request.taskId)
      this.#state.runtime.activeRequest = undefined
      this.#activeWorkingState = undefined
      await this.#save()
      this.#notify()
    }
  }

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

  async #persistCookies(cookies: Cookie[], taskId: string): Promise<void> {
    if (cookies.length === 0) {
      delete this.#state.encryptedXhsCookies
      await this.#save()
      return
    }

    const persistence = persistCookieSnapshot(cookies, this.#secrets)
    if (persistence.shouldClear) {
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

  #patchRuntimeEvent(eventId: string, patch: TaskEventPatch): void {
    this.#state.runtime.interruptedTimeline = patchTaskEvents(this.#state.runtime.interruptedTimeline, eventId, patch)
  }

  #expirePendingLoginQrEvents(): void {
    this.#state.committed.timeline = expirePendingLoginQrEvents(this.#state.committed.timeline)
    this.#state.runtime.interruptedTimeline = expirePendingLoginQrEvents(this.#state.runtime.interruptedTimeline)
  }

  #notify(): void {
    this.#onState(this.getSnapshot())
  }

  #save(): Promise<void> {
    this.#saveChain = this.#saveChain.then(() => writeState(this.#statePath, this.#state))
    return this.#saveChain
  }
}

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

async function writeState(statePath: string, state: PersistedWorkspaceStateV1): Promise<void> {
  const temporaryPath = `${statePath}.tmp`
  await mkdir(path.dirname(statePath), { recursive: true })
  await writeFile(temporaryPath, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
  await rename(temporaryPath, statePath)
}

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

export function persistCookieSnapshot(cookies: Cookie[], secrets: SecretCodec): PersistedCookieSnapshotResult {
  if (cookies.length === 0) {
    return { shouldClear: true, shouldWarn: false }
  }

  const encryptedXhsCookies = secrets.encrypt(JSON.stringify(cookies))
  return encryptedXhsCookies
    ? { encryptedXhsCookies, shouldClear: false, shouldWarn: false }
    : { shouldClear: true, shouldWarn: true }
}

function uniqueWarnings(warnings: string[]): string[] {
  return [...new Set(warnings.filter(Boolean))]
}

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

function readCookies(encrypted: string | undefined, secrets: SecretCodec): Cookie[] {
  if (!encrypted) return []
  try {
    const raw = secrets.decrypt(encrypted)
    return raw ? (JSON.parse(raw) as Cookie[]) : []
  } catch {
    return []
  }
}

function formatTimestamp(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
