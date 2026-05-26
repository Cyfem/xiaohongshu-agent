import { contextBridge, ipcRenderer } from 'electron';
const api = {
    getConfig() {
        return ipcRenderer.invoke('config:get');
    },
    saveConfig(config) {
        return ipcRenderer.invoke('config:save', config);
    },
    startAnalysis(request) {
        return ipcRenderer.invoke('analysis:start', request);
    },
    onTaskEvent(listener) {
        const wrapped = (_event, payload) => listener(payload);
        ipcRenderer.on('task:event', wrapped);
        return () => ipcRenderer.removeListener('task:event', wrapped);
    },
};
contextBridge.exposeInMainWorld('xhsAgent', api);
