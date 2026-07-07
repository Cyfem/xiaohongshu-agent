import {
  Agent,
  Tool,
  type AgentOptions,
  type OpenAIChatContext,
  type OpenAIChatProtocol,
} from '@ruixutong.manee/agent-framework'
import { z } from 'zod'
import type { Cookie } from 'playwright'
import type { TaskEvent, TaskEventPatch, WorkImage, XhsComment, XhsLoginQrCode, XhsNote } from '../src/shared/types'
import { XhsTool, type Feed, type FeedDetailResponse, type UserProfileResponse } from './xhs-sdk/index.js'

/** Agent 内部候选笔记，保留后续读取详情和作者主页所需的小红书令牌。 */
export interface CandidateNote extends XhsNote {
  xsecToken: string
  userId?: string
}

/** Agent 内部候选图片，记录来源笔记以便结果区和详情链路关联。 */
export interface CandidateImage extends WorkImage {
  feedId: string
}

/** 右侧结果区当前选中的候选 ID 集合。 */
export interface ResultSelectionState {
  noteIds: string[]
  imageIds: string[]
}

/** 单个 Agent 任务运行期间维护的候选池和精选结果。 */
export interface AgentWorkingState {
  candidateNotes: Record<string, CandidateNote>
  candidateImages: Record<string, CandidateImage>
  selectedResults: ResultSelectionState
}

interface XiaohongshuAgentOptions extends AgentOptions<OpenAIChatProtocol> {
  xhsTool: XhsTool
  taskId: string
  maxNotes: number
  workingState: AgentWorkingState
  emit: (event: TaskEvent) => void
  patchEvent: (eventId: string, patch: TaskEventPatch) => void
  expirePendingLoginQrEvents: () => void
  onWorkingStateChanged: () => void
  persistCookies: (cookies: Cookie[]) => Promise<void>
}

/** update-results 工具的参数约束，要求至少更新笔记或图片中的一类结果。 */
const resultUpdateSchema = z
  .object({
    notes: z
      .object({
        mode: z.enum(['append', 'remove', 'replace']),
        ids: z.array(z.string().min(1)),
      })
      .optional(),
    images: z
      .object({
        mode: z.enum(['append', 'remove', 'replace']),
        ids: z.array(z.string().min(1)),
      })
      .optional(),
  })
  .refine((value) => value.notes !== undefined || value.images !== undefined, {
    message: 'notes or images is required',
  })

/** 工具调用在工作台系统消息中的中文标签。 */
const toolLabels: Record<string, string> = {
  'xhs-login': '获取小红书登录状态或二维码',
  'xhs-wait-for-login': '等待扫码登录完成',
  'xhs-status': '检查小红书登录状态',
  'xhs-logout': '退出小红书登录',
  'xhs-list': '读取首页笔记',
  'xhs-search': '搜索小红书笔记',
  'xhs-detail': '读取笔记详情',
  'xhs-profile': '读取作者主页',
  'xhs-me': '读取我的主页',
  'update-results': '更新右侧精选结果',
  'get-results': '读取右侧精选结果',
  'get-skill': '读取工作手册',
  'end-agent': '完成任务',
}

/** 把 Agent framework 工具调用映射到小红书浏览器工具和 workspace 事件。 */
export class XiaohongshuAgent extends Agent<OpenAIChatProtocol> {
  /** 当前任务的候选池和右侧结果选择，运行中会被工具持续更新。 */
  readonly workingState: AgentWorkingState

  #xhsTool: XhsTool
  #taskId: string
  #maxNotes: number
  #emit: XiaohongshuAgentOptions['emit']
  #patchEvent: XiaohongshuAgentOptions['patchEvent']
  #expirePendingLoginQrEvents: XiaohongshuAgentOptions['expirePendingLoginQrEvents']
  #onWorkingStateChanged: XiaohongshuAgentOptions['onWorkingStateChanged']
  #persistCookies: XiaohongshuAgentOptions['persistCookies']
  #latestLoginQrEvent: TaskEvent | undefined

  /** 注入小红书工具、workspace 回调和 Agent framework 所需的模型上下文。 */
  constructor(options: XiaohongshuAgentOptions) {
    const {
      xhsTool,
      taskId,
      maxNotes,
      workingState,
      emit,
      patchEvent,
      expirePendingLoginQrEvents,
      onWorkingStateChanged,
      persistCookies,
      ...agentOptions
    } = options
    super(agentOptions)

    this.#xhsTool = xhsTool
    this.#taskId = taskId
    this.#maxNotes = maxNotes
    this.workingState = workingState
    this.#emit = emit
    this.#patchEvent = patchEvent
    this.#expirePendingLoginQrEvents = expirePendingLoginQrEvents
    this.#onWorkingStateChanged = onWorkingStateChanged
    this.#persistCookies = persistCookies
    this.#wireEvents()
  }

  /** 检查或启动扫码登录；未登录时把二维码事件推送到工作台。 */
  @Tool({
    name: 'xhs-login',
    description: '启动小红书扫码登录。如果已经登录则直接返回当前登录状态；否则把二维码展示到工作台。',
    parameters: z.object({
      timeoutSeconds: z.number().int().positive().max(600).optional(),
    }),
  })
  async #login(parameters: unknown): Promise<Record<string, unknown>> {
    const { timeoutSeconds = 240 } = parameters as { timeoutSeconds?: number }
    const result = await this.#callXhs(() => this.#xhsTool.login({ timeoutMs: timeoutSeconds * 1000 }))

    if (result.isLoggedIn) {
      this.#patchLatestLoginQr('confirmed')
      return {
        isLoggedIn: true,
        username: result.username,
      }
    }

    // 新二维码出现前先让旧二维码过期，避免工作台同时展示多个可扫码状态。
    this.#patchLatestLoginQr('expired')
    this.#expirePendingLoginQrEvents()
    this.#latestLoginQrEvent = this.#emitEvent({
      role: 'assistant',
      text: '请使用小红书 App 扫描二维码完成登录。',
      xhsLoginQr: {
        imageSrc: result.qrCode.image,
        status: 'waiting',
        title: '扫码登录小红书',
        description: '扫码并在手机端确认后，我会继续处理任务。',
        expiresInSeconds: timeoutSeconds,
      },
      status: 'running',
    })

    return {
      isLoggedIn: false,
      qrCodeDisplayed: true,
      timeout: result.qrCode.timeout,
      nextStep: 'Call xhs-wait-for-login after the user scans the displayed QR code.',
    }
  }

  /** 等待最近一次二维码登录完成，并把登录结果同步回工作台二维码卡片。 */
  @Tool({
    name: 'xhs-wait-for-login',
    description: '在二维码已经展示给用户后等待扫码登录完成。',
  })
  async #waitForLogin(): Promise<Record<string, unknown>> {
    const status = await this.#callXhs(() => this.#xhsTool.waitForLogin())
    this.#patchLatestLoginQr(status.is_logged_in ? 'confirmed' : 'expired')

    this.#emitEvent({
      role: 'system',
      text: status.is_logged_in ? '小红书扫码登录成功。' : '等待扫码超时或登录未完成。',
      status: status.is_logged_in ? 'done' : 'failed',
    })

    return {
      isLoggedIn: status.is_logged_in,
      username: status.username,
    }
  }

  /** 返回当前小红书 cookie 是否仍对应已登录账户。 */
  @Tool({
    name: 'xhs-status',
    description: '检查当前小红书登录状态。',
  })
  async #status(): Promise<Record<string, unknown>> {
    const status = await this.#callXhs(() => this.#xhsTool.status())
    return { isLoggedIn: status.is_logged_in, username: status.username }
  }

  /** 清除小红书登录态，并通过通用调用包装持久化 cookie 变化。 */
  @Tool({
    name: 'xhs-logout',
    description: '退出小红书并清除当前桌面应用保存的登录状态。',
  })
  async #logout(): Promise<Record<string, unknown>> {
    const result = await this.#callXhs(() => this.#xhsTool.logout())
    return { ...result }
  }

  /** 读取首页信息流，并把可用笔记登记到候选池。 */
  @Tool({
    name: 'xhs-list',
    description: '读取当前小红书首页信息流；仅在已登录时调用。',
  })
  async #list(): Promise<Record<string, unknown>> {
    await this.#assertLoggedIn()
    const result = await this.#callXhs(() => this.#xhsTool.list())
    return this.#storeFeeds(result.feeds)
  }

  /** 按关键词和筛选项搜索笔记，并把结果登记为后续可选择的候选。 */
  @Tool({
    name: 'xhs-search',
    description: '按关键词搜索小红书笔记，并把返回的笔记登记为可展示候选；仅在已登录时调用。',
    parameters: z.object({
      keyword: z.string().trim().min(1),
      sortBy: z.string().trim().min(1).optional(),
      noteType: z.string().trim().min(1).optional(),
      publishTime: z.string().trim().min(1).optional(),
      searchScope: z.string().trim().min(1).optional(),
      location: z.string().trim().min(1).optional(),
    }),
  })
  async #search(parameters: unknown): Promise<Record<string, unknown>> {
    await this.#assertLoggedIn()
    const input = parameters as {
      keyword: string
      sortBy?: string
      noteType?: string
      publishTime?: string
      searchScope?: string
      location?: string
    }
    const result = await this.#callXhs(() =>
      this.#xhsTool.search({
        keyword: input.keyword,
        filters: {
          sortBy: input.sortBy,
          noteType: input.noteType,
          publishTime: input.publishTime,
          searchScope: input.searchScope,
          location: input.location,
        },
      }),
    )
    return this.#storeFeeds(result.feeds)
  }

  /** 读取候选笔记详情，合并列表摘要与详情页正文、图片和评论。 */
  @Tool({
    name: 'xhs-detail',
    description:
      '读取一篇候选笔记的详情及页面初始显示的评论。只能传入此前 list/search 获得的 feedId，不会继续加载评论或展开回复。',
    parameters: z.object({
      feedId: z.string().min(1),
    }).strict(),
  })
  async #detail(parameters: unknown): Promise<Record<string, unknown>> {
    await this.#assertLoggedIn()
    const { feedId } = parameters as { feedId: string }
    const candidate = this.workingState.candidateNotes[feedId]
    if (!candidate?.xsecToken) {
      // 只允许读取真实候选，防止模型编造 feedId 或安全令牌。
      throw new Error('Unknown candidate feedId. Call xhs-search or xhs-list first.')
    }

    const detail = await this.#callXhs(() =>
      this.#xhsTool.detail({
        feedId,
        xsecToken: candidate.xsecToken,
      }),
    )
    const updated = mergeDetail(candidate, detail)
    // 详情更新不能丢失列表阶段已有的互动数据和候选身份。
    this.workingState.candidateNotes[feedId] = updated
    this.#storeDetailImages(updated)
    this.#onWorkingStateChanged()
    this.#emitEvent({
      role: 'assistant',
      text: `已读取笔记详情：${updated.title}`,
      notes: [toPublicNote(updated)],
      status: 'done',
    })

    return {
      note: noteSummary(updated),
      content: updated.content,
      imageIds: updated.images.map((_url, index) => detailImageId(feedId, index)),
      comments: updated.commentList,
    }
  }

  /** 读取候选笔记作者主页，并把主页笔记继续纳入候选池。 */
  @Tool({
    name: 'xhs-profile',
    description: '读取一条候选笔记作者的主页；参数是此前搜索或首页列表得到的 feedId。',
    parameters: z.object({
      feedId: z.string().min(1),
    }).strict(),
  })
  async #profile(parameters: unknown): Promise<Record<string, unknown>> {
    await this.#assertLoggedIn()
    const { feedId } = parameters as { feedId: string }
    const candidate = this.workingState.candidateNotes[feedId]
    if (!candidate?.userId || !candidate.xsecToken) {
      throw new Error('The candidate note does not provide a usable author reference.')
    }
    const profile = await this.#callXhs(() =>
      this.#xhsTool.profile({
        userId: candidate.userId,
        xsecToken: candidate.xsecToken,
      }),
    )
    return this.#storeProfile(profile)
  }

  /** 读取当前登录账号主页，并把主页笔记纳入候选池。 */
  @Tool({
    name: 'xhs-me',
    description: '读取当前已登录小红书账户的主页信息。',
  })
  async #me(): Promise<Record<string, unknown>> {
    await this.#assertLoggedIn()
    const profile = await this.#callXhs(() => this.#xhsTool.me())
    return this.#storeProfile(profile)
  }

  /** 按候选 ID 更新右侧精选结果，拒绝模型生成的未知 ID。 */
  @Tool({
    name: 'update-results',
    description:
      '维护工作台右侧精选笔记和图片。只能使用 xhs-list、xhs-search 或 xhs-detail 已返回的候选 id。',
    parameters: resultUpdateSchema,
  })
  #updateResults(parameters: unknown): Record<string, unknown> {
    const update = parameters as z.infer<typeof resultUpdateSchema>
    const next: ResultSelectionState = {
      noteIds: [...this.workingState.selectedResults.noteIds],
      imageIds: [...this.workingState.selectedResults.imageIds],
    }
    if (update.notes) {
      validateIds(update.notes.ids, this.workingState.candidateNotes, 'note')
      next.noteIds = applySelectionUpdate(next.noteIds, update.notes.mode, update.notes.ids)
    }
    if (update.images) {
      validateIds(update.images.ids, this.workingState.candidateImages, 'image')
      next.imageIds = applySelectionUpdate(next.imageIds, update.images.mode, update.images.ids)
    }
    // 只有全部 ID 校验通过后才提交选择结果，避免半更新。
    this.workingState.selectedResults.noteIds = next.noteIds
    this.workingState.selectedResults.imageIds = next.imageIds
    this.#onWorkingStateChanged()
    return this.#selectedResultSummary()
  }

  /** 返回当前右侧精选结果的轻量摘要，供 Agent 规划后续动作。 */
  @Tool({
    name: 'get-results',
    description: '读取当前工作台右侧已经选择展示的笔记和图片。',
  })
  #getResults(): Record<string, unknown> {
    return this.#selectedResultSummary()
  }

  /** 订阅 Agent framework 的工具和模型事件，并转换成工作台时间线。 */
  #wireEvents(): void {
    for (const tool of this.tools) {
      this.onBeforeToolCall(tool.name, () => {
        this.#emitEvent({
          role: 'system',
          text: `正在调用工具：${toolLabels[tool.name] ?? tool.name}`,
          toolName: tool.name,
          status: 'running',
        })
      })
      this.onAfterToolCall(tool.name, () => {
        this.#emitEvent({
          role: 'system',
          text: `工具调用完成：${toolLabels[tool.name] ?? tool.name}`,
          toolName: tool.name,
          status: 'done',
        })
      })
    }

    this.onToolCallError((name, _triggerType, error) => {
      this.#emitEvent({
        role: 'system',
        text: `工具调用失败：${toolLabels[name] ?? name}。${toErrorMessage(error)}`,
        toolName: name,
        status: 'failed',
      })
    })

    this.onModelResponse((messages) => {
      const markdown = messages.flatMap(readAssistantText).join('\n\n').trim()
      if (markdown) {
        // 模型自然语言响应作为 assistant markdown 展示，工具事件另走系统消息。
        this.#emitEvent({ role: 'assistant', markdown, status: 'done' })
      }
    })
  }

  /** 数据读取工具统一要求已登录，否则提示模型先走扫码流程。 */
  async #assertLoggedIn(): Promise<void> {
    const status = await this.#callXhs(() => this.#xhsTool.status())
    if (!status.is_logged_in) {
      throw new Error('Not logged in. Call xhs-login and complete QR login before reading data.')
    }
  }

  /** 包装所有小红书工具调用，确保成功或失败后都尝试持久化最新 cookie。 */
  async #callXhs<T>(action: () => Promise<T>): Promise<T> {
    try {
      return await action()
    } finally {
      await this.#persistCookies(this.#xhsTool.getCookieSnapshot())
    }
  }

  /** 将列表或搜索返回的 feed 写入候选池，并返回给模型可引用的轻量摘要。 */
  #storeFeeds(feeds: Feed[]): Record<string, unknown> {
    const stored = feeds.slice(0, this.#maxNotes).flatMap((feed) => {
      const candidate = candidateFromFeed(feed)
      if (!candidate) return []
      const merged = mergeCandidateSummary(this.workingState.candidateNotes[candidate.id], candidate)
      this.workingState.candidateNotes[candidate.id] = merged
      const coverImage = coverCandidate(merged)
      if (coverImage) this.workingState.candidateImages[coverImage.id] = coverImage
      return [noteSummary(merged)]
    })
    this.#onWorkingStateChanged()
    return { count: stored.length, notes: stored }
  }

  /** 将用户主页响应中的资料和笔记统一整理为工具返回值。 */
  #storeProfile(profile: UserProfileResponse): Record<string, unknown> {
    const stored = this.#storeFeeds(profile.feeds)
    return {
      user: profile.userBasicInfo,
      interactions: profile.interactions,
      ...stored,
    }
  }

  /** 为详情页正文图片生成稳定候选图片 ID。 */
  #storeDetailImages(note: CandidateNote): void {
    note.images.forEach((url, index) => {
      const id = detailImageId(note.id, index)
      this.workingState.candidateImages[id] = { id, url, alt: note.title, feedId: note.id }
    })
  }

  /** 返回右侧已选结果摘要，缺失候选会以 undefined 暴露给模型自查。 */
  #selectedResultSummary(): Record<string, unknown> {
    return {
      notes: this.workingState.selectedResults.noteIds.map((id) =>
        noteSummary(this.workingState.candidateNotes[id]),
      ),
      images: this.workingState.selectedResults.imageIds.map((id) => ({
        id,
        url: this.workingState.candidateImages[id]?.url,
      })),
    }
  }

  /** 更新最近一次二维码事件状态，终态后释放引用避免误 patch 旧事件。 */
  #patchLatestLoginQr(status: XhsLoginQrCode['status']): void {
    const event = this.#latestLoginQrEvent
    if (!event?.xhsLoginQr) return
    if (!['waiting', 'scanned'].includes(event.xhsLoginQr.status)) {
      this.#latestLoginQrEvent = undefined
      return
    }
    if (event.xhsLoginQr.status === status) return

    const xhsLoginQr: XhsLoginQrCode = {
      ...event.xhsLoginQr,
      status,
      description:
        status === 'confirmed'
          ? '登录已完成，可以继续处理任务。'
          : status === 'expired'
            ? '该二维码已失效，如需登录请重新获取二维码。'
            : event.xhsLoginQr.description,
    }
    event.xhsLoginQr = xhsLoginQr
    this.#patchEvent(event.eventId, { xhsLoginQr })
    if (status === 'confirmed' || status === 'expired') {
      this.#latestLoginQrEvent = undefined
    }
  }

  /** 为当前任务补齐事件元信息并发送给 workspace。 */
  #emitEvent(event: Omit<TaskEvent, 'eventId' | 'taskId' | 'timestamp'>): TaskEvent {
    const taskEvent = {
      ...event,
      eventId: crypto.randomUUID(),
      taskId: this.#taskId,
      timestamp: formatTimestamp(),
    }
    this.#emit(taskEvent)
    return taskEvent
  }
}

/** 创建没有候选和精选结果的任务工作状态。 */
export function createEmptyWorkingState(): AgentWorkingState {
  return {
    candidateNotes: {},
    candidateImages: {},
    selectedResults: { noteIds: [], imageIds: [] },
  }
}

/** 克隆工作状态，隔离运行中修改和已提交历史。 */
export function cloneWorkingState(state: AgentWorkingState): AgentWorkingState {
  return structuredClone(state)
}

/** 将当前选中的候选笔记转换为渲染层公开模型。 */
export function selectedNotes(state: AgentWorkingState): XhsNote[] {
  return state.selectedResults.noteIds.flatMap((id) => {
    const note = state.candidateNotes[id]
    return note ? [toPublicNote(note)] : []
  })
}

/** 将当前选中的候选图片转换为渲染层公开模型。 */
export function selectedImages(state: AgentWorkingState): WorkImage[] {
  return state.selectedResults.imageIds.flatMap((id) => {
    const image = state.candidateImages[id]
    return image ? [{ id: image.id, url: image.url, alt: image.alt }] : []
  })
}

/** 从小红书信息流记录中提取可继续读取详情的候选笔记。 */
function candidateFromFeed(feed: Feed): CandidateNote | undefined {
  if (!feed.id || !feed.xsecToken) return undefined
  const card = feed.noteCard
  const cover = card?.cover?.urlDefault ?? card?.cover?.url ?? card?.cover?.infoList?.[0]?.url ?? ''
  return {
    id: feed.id,
    xsecToken: feed.xsecToken,
    userId: card?.user?.userId,
    cover,
    title: card?.displayTitle ?? '未命名笔记',
    author: card?.user?.nickname ?? card?.user?.nickName ?? '未知作者',
    avatar: card?.user?.avatar ?? '',
    likes: parseMetric(card?.interactInfo?.likedCount),
    comments: parseMetric(card?.interactInfo?.commentCount),
    saves: parseMetric(card?.interactInfo?.collectedCount),
    content: '',
    images: [],
    commentList: [],
    detailLoaded: false,
  }
}

/** 合并列表阶段重复出现的候选；已有详情时保留正文、图片和评论。 */
export function mergeCandidateSummary(existing: CandidateNote | undefined, incoming: CandidateNote): CandidateNote {
  if (!existing?.detailLoaded) return incoming
  return {
    ...incoming,
    content: existing.content,
    images: existing.images,
    commentList: existing.commentList,
    detailLoaded: existing.detailLoaded,
  }
}

/** 将详情页响应合并回候选笔记，补齐正文图片和评论摘录。 */
function mergeDetail(candidate: CandidateNote, response: FeedDetailResponse): CandidateNote {
  const note = response.data.note
  return {
    ...candidate,
    title: note.title ?? candidate.title,
    author: note.user?.nickname ?? note.user?.nickName ?? candidate.author,
    avatar: note.user?.avatar ?? candidate.avatar,
    likes: parseMetric(note.interactInfo?.likedCount) || candidate.likes,
    comments: parseMetric(note.interactInfo?.commentCount) || candidate.comments,
    saves: parseMetric(note.interactInfo?.collectedCount) || candidate.saves,
    content: note.desc ?? '',
    images: (note.imageList ?? []).flatMap((image) =>
      image.urlDefault ?? image.urlPre ? [image.urlDefault ?? image.urlPre ?? ''] : [],
    ),
    commentList: (response.data.comments.list ?? []).map(commentFromRaw),
    detailLoaded: true,
  }
}

/** 将页面原始评论节点归一化为工作台展示结构。 */
function commentFromRaw(comment: { content?: string; userInfo?: { nickname?: string; nickName?: string } }): XhsComment {
  return {
    user: comment.userInfo?.nickname ?? comment.userInfo?.nickName ?? '用户',
    text: comment.content ?? '',
  }
}

/** 将候选笔记封面注册为可被右侧结果区选择的图片。 */
function coverCandidate(note: CandidateNote): CandidateImage | undefined {
  if (!note.cover) return undefined
  return { id: `${note.id}:cover`, url: note.cover, alt: note.title, feedId: note.id }
}

/** 为详情页正文图片生成与 feedId 绑定的稳定 ID。 */
function detailImageId(feedId: string, index: number): string {
  return `${feedId}:image:${index}`
}

/** 生成返回给模型的候选笔记摘要，避免把完整正文和图片列表塞回上下文。 */
function noteSummary(note: CandidateNote | undefined): Record<string, unknown> | undefined {
  if (!note) return undefined
  return {
    id: note.id,
    title: note.title,
    author: note.author,
    likes: note.likes,
    comments: note.comments,
    saves: note.saves,
    coverImageId: note.cover ? `${note.id}:cover` : undefined,
    detailLoaded: note.detailLoaded,
  }
}

/** 去除内部令牌字段，得到渲染层可展示的公开笔记。 */
function toPublicNote(note: CandidateNote): XhsNote {
  return {
    id: note.id,
    cover: note.cover,
    title: note.title,
    author: note.author,
    avatar: note.avatar,
    likes: note.likes,
    comments: note.comments,
    saves: note.saves,
    content: note.content,
    images: note.images,
    commentList: note.commentList,
    detailLoaded: note.detailLoaded,
  }
}

/** 校验模型选择的 ID 均来自已知候选池。 */
function validateIds<T>(ids: string[], candidates: Record<string, T>, kind: string): void {
  const unknown = ids.find((id) => candidates[id] === undefined)
  if (unknown) throw new Error(`Unknown ${kind} candidate id: ${unknown}`)
}

/** 按 append/remove/replace 语义更新精选结果，并自动去重。 */
function applySelectionUpdate(current: string[], mode: 'append' | 'remove' | 'replace', ids: string[]): string[] {
  if (mode === 'replace') return [...new Set(ids)]
  if (mode === 'remove') {
    const removed = new Set(ids)
    return current.filter((id) => !removed.has(id))
  }
  return [...new Set([...current, ...ids])]
}

/** 解析小红书页面中的中文互动数字，例如 `1.2万`。 */
function parseMetric(value?: string): number {
  if (!value) return 0
  const normalized = value.replace(/,/g, '').trim()
  const multiplier = normalized.includes('万') ? 10000 : normalized.includes('千') ? 1000 : 1
  const numeric = Number.parseFloat(normalized)
  return Number.isFinite(numeric) ? Math.round(numeric * multiplier) : 0
}

/** 从 Agent framework 的 assistant 消息结构中抽取可展示文本。 */
function readAssistantText(message: OpenAIChatContext): string[] {
  if (message.role !== 'assistant' || !message.content) return []
  if (typeof message.content === 'string') return [message.content]
  return message.content.flatMap((part) => (part.type === 'text' ? [part.text] : []))
}

/** 生成工作台时间线使用的本地时间。 */
function formatTimestamp(): string {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** 将未知异常转换为工具失败消息中的文本。 */
function toErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error)
}
