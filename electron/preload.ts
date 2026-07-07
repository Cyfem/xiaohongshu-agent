import { contextBridge, ipcRenderer } from 'electron'
import type { AgentConfig, AnalysisRequest, SaveConfigResult, WorkspaceState, XhsAgentApi } from '../src/shared/types'

/** 通过 contextBridge 暴露给渲染层的最小 Agent API，所有能力都经 IPC 进入主进程。 */
const api: XhsAgentApi = {
  /** 读取主进程持久化的 Agent 配置。 */
  getConfig() {
    return ipcRenderer.invoke('config:get') as Promise<AgentConfig>
  },
  /** 保存 Agent 配置，由主进程决定是否允许和是否安全落盘。 */
  saveConfig(config: AgentConfig) {
    return ipcRenderer.invoke('config:save', config) as Promise<SaveConfigResult>
  },
  /** 读取当前 workspace 快照，用于渲染层首次进入页面。 */
  getWorkspaceState() {
    return ipcRenderer.invoke('workspace:get') as Promise<WorkspaceState>
  },
  /** 将一次分析请求提交到主进程串行队列。 */
  enqueueAnalysis(request: AnalysisRequest) {
    return ipcRenderer.invoke('analysis:enqueue', request) as Promise<{ taskId: string }>
  },
  /** 订阅主进程广播的 workspace 实时状态。 */
  onWorkspaceState(listener: (state: WorkspaceState) => void) {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: WorkspaceState) => listener(payload)
    ipcRenderer.on('workspace:state', wrapped)
    // 与 React effect cleanup 配套，避免组件卸载后继续接收 workspace 广播。
    return () => ipcRenderer.removeListener('workspace:state', wrapped)
  },
}

contextBridge.exposeInMainWorld('xhsAgent', api)
