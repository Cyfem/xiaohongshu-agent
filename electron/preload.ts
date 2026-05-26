import { contextBridge, ipcRenderer } from 'electron'
import type { AgentConfig, AnalysisRequest, TaskEvent, XhsAgentApi } from '../src/shared/types'

const api: XhsAgentApi = {
  getConfig() {
    return ipcRenderer.invoke('config:get') as Promise<AgentConfig>
  },
  saveConfig(config: AgentConfig) {
    return ipcRenderer.invoke('config:save', config) as Promise<void>
  },
  startAnalysis(request: AnalysisRequest) {
    return ipcRenderer.invoke('analysis:start', request) as Promise<{ taskId: string }>
  },
  onTaskEvent(listener: (event: TaskEvent) => void) {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: TaskEvent) => listener(payload)
    ipcRenderer.on('task:event', wrapped)
    return () => ipcRenderer.removeListener('task:event', wrapped)
  },
}

contextBridge.exposeInMainWorld('xhsAgent', api)
