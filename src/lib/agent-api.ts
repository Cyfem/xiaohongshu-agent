import { createTaskTimeline } from '@/shared/mock-data'
import { DEFAULT_AGENT_CONFIG, type AgentConfig, type AnalysisRequest, type TaskEvent, type XhsAgentApi } from '@/shared/types'

let browserConfig: AgentConfig = DEFAULT_AGENT_CONFIG
const browserListeners = new Set<(event: TaskEvent) => void>()

function timestamp() {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function createBrowserMockApi(): XhsAgentApi {
  return {
    async getConfig() {
      return browserConfig
    },
    async saveConfig(config) {
      browserConfig = { ...config, apiKey: config.apiKey ? '已在 Electron 中加密保存' : '' }
    },
    async startAnalysis(request: AnalysisRequest) {
      const taskId = crypto.randomUUID()
      createTaskTimeline(request.query, request.config.maxNotes).forEach((event, index) => {
        window.setTimeout(() => {
          browserListeners.forEach((listener) =>
            listener({
              ...event,
              taskId,
              timestamp: timestamp(),
            }),
          )
        }, 300 + index * 650)
      })

      return { taskId }
    },
    onTaskEvent(listener) {
      browserListeners.add(listener)
      return () => browserListeners.delete(listener)
    },
  }
}

const browserMockApi = createBrowserMockApi()

export function getAgentApi() {
  return window.xhsAgent ?? browserMockApi
}
