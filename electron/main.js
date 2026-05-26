import { app, BrowserWindow, ipcMain, safeStorage } from 'electron';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { DEFAULT_AGENT_CONFIG } from '../src/shared/types';
import { createTaskTimeline } from '../src/shared/mock-data';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
process.env.APP_ROOT = path.join(__dirname, '..');
export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron');
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist');
process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST;
let mainWindow = null;
let memoryApiKey = '';
const activeTimers = new Map();
function configPath() {
    return path.join(app.getPath('userData'), 'config.json');
}
function normalizeConfig(config) {
    return {
        ...DEFAULT_AGENT_CONFIG,
        ...config,
        temperature: typeof config?.temperature === 'number'
            ? Math.min(1, Math.max(0, config.temperature))
            : DEFAULT_AGENT_CONFIG.temperature,
        maxNotes: typeof config?.maxNotes === 'number'
            ? Math.min(100, Math.max(1, Math.round(config.maxNotes)))
            : DEFAULT_AGENT_CONFIG.maxNotes,
        apiKey: config?.apiKey ?? '',
    };
}
function decryptApiKey(encryptedApiKey) {
    if (!encryptedApiKey || !safeStorage.isEncryptionAvailable()) {
        return memoryApiKey;
    }
    try {
        return safeStorage.decryptString(Buffer.from(encryptedApiKey, 'base64'));
    }
    catch (error) {
        console.warn('Failed to decrypt saved API key. Falling back to memory value.', error);
        return memoryApiKey;
    }
}
function encryptApiKey(apiKey) {
    if (!apiKey || !safeStorage.isEncryptionAvailable()) {
        memoryApiKey = apiKey;
        return undefined;
    }
    memoryApiKey = '';
    return safeStorage.encryptString(apiKey).toString('base64');
}
async function loadConfig() {
    try {
        const raw = await readFile(configPath(), 'utf8');
        const persisted = JSON.parse(raw);
        const apiKey = decryptApiKey(persisted.encryptedApiKey);
        return normalizeConfig({ ...persisted, apiKey });
    }
    catch {
        return DEFAULT_AGENT_CONFIG;
    }
}
async function saveConfig(config) {
    const normalized = normalizeConfig(config);
    const encryptedApiKey = encryptApiKey(normalized.apiKey);
    const persisted = {
        baseUrl: normalized.baseUrl,
        model: normalized.model,
        temperature: normalized.temperature,
        maxNotes: normalized.maxNotes,
        systemPrompt: normalized.systemPrompt,
        encryptedApiKey,
    };
    await mkdir(path.dirname(configPath()), { recursive: true });
    await writeFile(configPath(), `${JSON.stringify(persisted, null, 2)}\n`, 'utf8');
}
function formatTimestamp() {
    return new Date().toLocaleTimeString('zh-CN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
    });
}
function emitTaskEvent(target, event) {
    if (target.isDestroyed())
        return;
    target.send('task:event', {
        ...event,
        timestamp: formatTimestamp(),
    });
}
function startMockAnalysis(target, request) {
    const taskId = randomUUID();
    const timeline = createTaskTimeline(request.query, request.config.maxNotes);
    const timers = timeline.map((event, index) => setTimeout(() => {
        emitTaskEvent(target, {
            ...event,
            taskId,
        });
    }, 350 + index * 850));
    activeTimers.set(taskId, timers);
    return taskId;
}
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1440,
        height: 900,
        minWidth: 1180,
        minHeight: 760,
        title: '小红书智能分析助手',
        backgroundColor: '#fff7f7',
        icon: path.join(process.env.VITE_PUBLIC, 'electron-vite.svg'),
        webPreferences: {
            preload: path.join(__dirname, 'preload.mjs'),
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: false,
        },
    });
    mainWindow.setMenuBarVisibility(false);
    mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    if (VITE_DEV_SERVER_URL) {
        mainWindow.loadURL(VITE_DEV_SERVER_URL);
    }
    else {
        mainWindow.loadFile(path.join(RENDERER_DIST, 'index.html'));
    }
}
ipcMain.handle('config:get', () => loadConfig());
ipcMain.handle('config:save', (_event, config) => saveConfig(config));
ipcMain.handle('analysis:start', (event, request) => ({
    taskId: startMockAnalysis(event.sender, request),
}));
app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
        mainWindow = null;
    }
});
app.on('before-quit', () => {
    for (const timers of activeTimers.values()) {
        timers.forEach((timer) => clearTimeout(timer));
    }
    activeTimers.clear();
});
app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
    }
});
app.whenReady().then(createWindow);
