import { contextBridge, ipcRenderer } from 'electron'
import type { AgentConfig, AnalysisRequest, SaveConfigResult, WorkspaceState, XhsAgentApi } from '../src/shared/types'

const api: XhsAgentApi = {
  getConfig() {
    return ipcRenderer.invoke('config:get') as Promise<AgentConfig>
  },
  saveConfig(config: AgentConfig) {
    return ipcRenderer.invoke('config:save', config) as Promise<SaveConfigResult>
  },
  getWorkspaceState() {
    return ipcRenderer.invoke('workspace:get') as Promise<WorkspaceState>
  },
  enqueueAnalysis(request: AnalysisRequest) {
    return ipcRenderer.invoke('analysis:enqueue', request) as Promise<{ taskId: string }>
  },
  onWorkspaceState(listener: (state: WorkspaceState) => void) {
    const wrapped = (_event: Electron.IpcRendererEvent, payload: WorkspaceState) => listener(payload)
    ipcRenderer.on('workspace:state', wrapped)
    return () => ipcRenderer.removeListener('workspace:state', wrapped)
  },
}

contextBridge.exposeInMainWorld('xhsAgent', api)
