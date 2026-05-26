export interface AgentConfig {
  apiKey: string
  baseUrl: string
  model: 'deepseek-chat' | 'deepseek-reasoner'
  temperature: number
  maxNotes: number
  systemPrompt: string
}

export interface AnalysisRequest {
  query: string
  config: AgentConfig
}

export interface WorkImage {
  url: string
  alt?: string
}

export type XhsLoginQrStatus = 'waiting' | 'scanned' | 'confirmed' | 'expired'

export interface XhsLoginQrCode {
  value: string
  status: XhsLoginQrStatus
  title?: string
  description?: string
  expiresInSeconds?: number
  isDemo?: boolean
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
}

export interface TaskEvent {
  taskId: string
  role: 'user' | 'assistant' | 'system'
  text?: string
  markdown?: string
  html?: string
  images?: WorkImage[]
  notes?: XhsNote[]
  xhsLoginQr?: XhsLoginQrCode
  status: 'running' | 'done'
  timestamp: string
}

export interface XhsAgentApi {
  getConfig: () => Promise<AgentConfig>
  saveConfig: (config: AgentConfig) => Promise<void>
  startAnalysis: (request: AnalysisRequest) => Promise<{ taskId: string }>
  onTaskEvent: (listener: (event: TaskEvent) => void) => () => void
}

export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  apiKey: '',
  baseUrl: 'https://api.deepseek.com/v1',
  model: 'deepseek-chat',
  temperature: 0.7,
  maxNotes: 20,
  systemPrompt: '你是一个小红书内容分析助手...',
}
