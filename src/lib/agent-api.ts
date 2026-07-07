import { DEFAULT_AGENT_CONFIG, EMPTY_WORKSPACE_STATE } from '@/shared/constant'
import type { AgentConfig, TaskEvent, WorkspaceState, XhsAgentApi } from '@/types/xhs-agent'

let browserConfig: AgentConfig = DEFAULT_AGENT_CONFIG
let browserState: WorkspaceState = EMPTY_WORKSPACE_STATE
const browserListeners = new Set<(state: WorkspaceState) => void>()

function timestamp() {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function emitBrowserEvent(event: TaskEvent) {
  browserState = { ...browserState, messages: [...browserState.messages, event] }
  browserListeners.forEach((listener) => listener(browserState))
}

function createBrowserFallbackApi(): XhsAgentApi {
  return {
    async getConfig() {
      return browserConfig
    },
    async saveConfig(config) {
      browserConfig = config
      return { warnings: [] }
    },
    async getWorkspaceState() {
      return browserState
    },
    async enqueueAnalysis(request) {
      const taskId = crypto.randomUUID()
      emitBrowserEvent({
        eventId: crypto.randomUUID(),
        taskId,
        role: 'user',
        text: request.query,
        status: 'queued',
        timestamp: timestamp(),
      })
      emitBrowserEvent({
        eventId: crypto.randomUUID(),
        taskId,
        role: 'system',
        text: '真实小红书 Agent 仅在 Electron 应用中运行，请启动桌面端执行该任务。',
        status: 'failed',
        timestamp: timestamp(),
      })
      return { taskId }
    },
    onWorkspaceState(listener) {
      browserListeners.add(listener)
      return () => browserListeners.delete(listener)
    },
  }
}

const browserFallbackApi = createBrowserFallbackApi()

export function getAgentApi() {
  return window.xhsAgent ?? browserFallbackApi
}
