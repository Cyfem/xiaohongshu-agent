import { DEFAULT_AGENT_CONFIG, EMPTY_WORKSPACE_STATE } from '@/shared/constant'
import type { AgentConfig, TaskEvent, WorkspaceState, XhsAgentApi } from '@/types/xhs-agent'

let browserConfig: AgentConfig = DEFAULT_AGENT_CONFIG
let browserState: WorkspaceState = EMPTY_WORKSPACE_STATE
const browserListeners = new Set<(state: WorkspaceState) => void>()

/** 生成与工作台消息一致的本地展示时间。 */
function timestamp() {
  return new Date().toLocaleTimeString('zh-CN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

/** 在浏览器预览 fallback 中模拟主进程的 workspace 广播。 */
function emitBrowserEvent(event: TaskEvent) {
  browserState = { ...browserState, messages: [...browserState.messages, event] }
  browserListeners.forEach((listener) => listener(browserState))
}

/** 创建仅用于 Vite 浏览器预览的 API，真实 Agent 能力仍只在 Electron 中运行。 */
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
      // 预览环境没有主进程队列，仍保留用户消息以便验证界面展示。
      emitBrowserEvent({
        eventId: crypto.randomUUID(),
        taskId,
        role: 'user',
        text: request.query,
        status: 'queued',
        timestamp: timestamp(),
      })
      // 明确提示能力边界，避免用户误以为浏览器预览已经执行真实采集。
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
      // 与 Electron preload API 保持一致，订阅方负责在 effect cleanup 中取消监听。
      return () => browserListeners.delete(listener)
    },
  }
}

const browserFallbackApi = createBrowserFallbackApi()

/** 优先返回 preload 暴露的真实 API，缺失时退回浏览器预览 API。 */
export function getAgentApi() {
  return window.xhsAgent ?? browserFallbackApi
}
