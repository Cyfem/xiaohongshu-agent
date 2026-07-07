import type { AgentConfig, WorkspaceState } from '../types/xhs-agent'

/** 持久化配置加载完成前使用的 Agent 默认配置。 */
export const DEFAULT_AGENT_CONFIG: AgentConfig = {
  apiKey: '',
  baseUrl: 'https://ark.cn-beijing.volces.com/api/coding/v3',
  model: 'doubao-seed-2-0-pro-260215',
  temperature: 0.7,
  maxNotes: 20,
  systemPrompt:
    '你是一个小红书内容分析助手。需要事实时先使用小红书工具，选择适合展示给用户的笔记和图片后调用 update-results。',
}

/** Electron 返回持久化或实时 workspace 前使用的空状态快照。 */
export const EMPTY_WORKSPACE_STATE: WorkspaceState = {
  messages: [],
  notes: [],
  images: [],
  queue: [],
  isRunning: false,
  configLocked: false,
}
