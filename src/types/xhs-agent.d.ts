/** Agent 运行所需的用户配置，渲染层和 Electron 主进程共享同一份字段契约。 */
export interface AgentConfig {
  /** OpenAI 兼容接口密钥，主进程保存时会优先走 safeStorage。 */
  apiKey: string
  /** 方舟 Coding Plan 或其他 OpenAI 兼容服务的基础地址。 */
  baseUrl: string
  /** Agent framework 调用的模型名称。 */
  model: string
  /** 模型采样温度，直接传给聊天模型。 */
  temperature: number
  /** 单次任务允许沉淀到结果区的候选笔记上限。 */
  maxNotes: number
  /** 追加给 Agent 的系统提示词，用于约束小红书分析策略。 */
  systemPrompt: string
}

/** 渲染层提交到 workspace 队列的一次分析请求。 */
export interface AnalysisRequest {
  query: string
  config: AgentConfig
}

/** 工作台可展示或预览的一张图片。 */
export interface WorkImage {
  id: string
  url: string
  alt?: string
}

/** 小红书二维码登录流程在工作台中的可见状态。 */
export type XhsLoginQrStatus = 'waiting' | 'scanned' | 'confirmed' | 'expired'

/** Agent 触发扫码登录时发送给渲染层展示的二维码载荷。 */
export interface XhsLoginQrCode {
  imageSrc: string
  status: XhsLoginQrStatus
  title?: string
  description?: string
  expiresInSeconds?: number
}

/** 从笔记详情页归一化出的评论摘要。 */
export interface XhsComment {
  user: string
  text: string
}

/** 右侧结果区和详情弹窗使用的公开笔记模型。 */
export interface XhsNote {
  id: string
  cover: string
  title: string
  author: string
  avatar: string
  likes: number
  comments: number
  saves: number
  content: string
  images: string[]
  commentList: XhsComment[]
  detailLoaded: boolean
}

/** 工作台消息和队列任务共用的任务状态集合。 */
export type TaskStatus = 'queued' | 'running' | 'done' | 'failed' | 'interrupted' | 'retrying' | 'warning'

/** 工作台时间线中的一条事件，可承载文本、Markdown、图片、笔记或扫码卡片。 */
export interface TaskEvent {
  eventId: string
  taskId: string
  role: 'user' | 'assistant' | 'system'
  text?: string
  markdown?: string
  html?: string
  images?: WorkImage[]
  notes?: XhsNote[]
  xhsLoginQr?: XhsLoginQrCode
  toolName?: string
  status: TaskStatus
  timestamp: string
}

/** 主进程按 eventId 局部更新消息时使用的补丁结构。 */
export type TaskEventPatch = Partial<Omit<TaskEvent, 'eventId' | 'taskId' | 'timestamp' | 'xhsLoginQr'>> & {
  xhsLoginQr?: Partial<XhsLoginQrCode>
}

/** 展示在 workspace 队列中的任务摘要。 */
export interface QueuedTaskState {
  taskId: string
  query: string
  status: 'queued' | 'running' | 'retrying'
  createdAt: string
}

/** 渲染层展示工作台的唯一状态快照，由 Electron 主进程持久化并广播。 */
export interface WorkspaceState {
  messages: TaskEvent[]
  notes: XhsNote[]
  images: WorkImage[]
  queue: QueuedTaskState[]
  isRunning: boolean
  configLocked: boolean
}

/** 保存配置后的主进程回执，warning 会作为系统消息展示给用户。 */
export interface SaveConfigResult {
  warnings: string[]
}

/** preload 暴露给渲染层的受控 Agent API。 */
export interface XhsAgentApi {
  getConfig: () => Promise<AgentConfig>
  saveConfig: (config: AgentConfig) => Promise<SaveConfigResult>
  getWorkspaceState: () => Promise<WorkspaceState>
  enqueueAnalysis: (request: AnalysisRequest) => Promise<{ taskId: string }>
  onWorkspaceState: (listener: (state: WorkspaceState) => void) => () => void
}
