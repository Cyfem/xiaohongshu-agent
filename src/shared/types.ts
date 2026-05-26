export interface AgentConfig {
  apiKey: string
  baseUrl: string
  model: string
  temperature: number
  maxNotes: number
  systemPrompt: string
}

export interface AnalysisRequest {
  query: string
  config: AgentConfig
}

export interface WorkImage {
  id: string
  url: string
  alt?: string
}

export type XhsLoginQrStatus = 'waiting' | 'scanned' | 'confirmed' | 'expired'

export interface XhsLoginQrCode {
  imageSrc: string
  status: XhsLoginQrStatus
  title?: string
  description?: string
  expiresInSeconds?: number
}

export interface XhsComment {
  user: string
  text: string
}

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

export type TaskStatus = 'queued' | 'running' | 'done' | 'failed' | 'interrupted' | 'retrying' | 'warning'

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

export type TaskEventPatch = Partial<Omit<TaskEvent, 'eventId' | 'taskId' | 'timestamp' | 'xhsLoginQr'>> & {
  xhsLoginQr?: Partial<XhsLoginQrCode>
}

export interface QueuedTaskState {
  taskId: string
  query: string
  status: 'queued' | 'running' | 'retrying'
  createdAt: string
}

export interface WorkspaceState {
  messages: TaskEvent[]
  notes: XhsNote[]
  images: WorkImage[]
  queue: QueuedTaskState[]
  isRunning: boolean
  configLocked: boolean
}

export interface SaveConfigResult {
  warnings: string[]
}

export interface XhsAgentApi {
  getConfig: () => Promise<AgentConfig>
  saveConfig: (config: AgentConfig) => Promise<SaveConfigResult>
  getWorkspaceState: () => Promise<WorkspaceState>
  enqueueAnalysis: (request: AnalysisRequest) => Promise<{ taskId: string }>
  onWorkspaceState: (listener: (state: WorkspaceState) => void) => () => void
}

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  apiKey: '',
  baseUrl: 'https://ark.cn-beijing.volces.com/api/coding/v3',
  model: 'doubao-seed-2-0-pro-260215',
  temperature: 0.7,
  maxNotes: 20,
  systemPrompt:
    '你是一个小红书内容分析助手。需要事实时先使用小红书工具，选择适合展示给用户的笔记和图片后调用 update-results。',
}

export const EMPTY_WORKSPACE_STATE: WorkspaceState = {
  messages: [],
  notes: [],
  images: [],
  queue: [],
  isRunning: false,
  configLocked: false,
}
