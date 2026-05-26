import { app, BrowserWindow, ipcMain, safeStorage } from 'electron'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { DEFAULT_AGENT_CONFIG, type AgentConfig, type AnalysisRequest, type SaveConfigResult } from '../src/shared/types'
import { WorkspaceService, type SecretCodec } from './workspace-service.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

process.env.APP_ROOT = path.join(__dirname, '..')

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron')
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist')

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL ? path.join(process.env.APP_ROOT, 'public') : RENDERER_DIST

type PersistedConfig = Omit<AgentConfig, 'apiKey'> & {
  encryptedApiKey?: string
}

let mainWindow: BrowserWindow | null = null
let workspaceService: WorkspaceService | undefined
let memoryApiKey = ''

function isSafeStorageAvailable(): boolean {
  try {
    return safeStorage.isEncryptionAvailable()
  } catch {
    return false
  }
}

const secretCodec: SecretCodec = {
  available: isSafeStorageAvailable,
  encrypt(value) {
    if (!value || !isSafeStorageAvailable()) return undefined
    try {
      return safeStorage.encryptString(value).toString('base64')
    } catch {
      return undefined
    }
  },
  decrypt(value) {
    if (!value || !isSafeStorageAvailable()) return undefined
    try {
      return safeStorage.decryptString(Buffer.from(value, 'base64'))
    } catch {
      return undefined
    }
  },
}

function configPath() {
  return path.join(app.getPath('userData'), 'config.json')
}

function workspacePath() {
  return path.join(app.getPath('userData'), 'workspace-state.json')
}

function normalizeConfig(config: Partial<AgentConfig> | null | undefined): AgentConfig {
  return {
    ...DEFAULT_AGENT_CONFIG,
    ...config,
    baseUrl:
      typeof config?.baseUrl === 'string' && config.baseUrl.trim()
        ? config.baseUrl.trim()
        : DEFAULT_AGENT_CONFIG.baseUrl,
    model:
      typeof config?.model === 'string' && config.model.trim()
        ? config.model.trim()
        : DEFAULT_AGENT_CONFIG.model,
    temperature:
      typeof config?.temperature === 'number'
        ? Math.min(1, Math.max(0, config.temperature))
        : DEFAULT_AGENT_CONFIG.temperature,
    maxNotes:
      typeof config?.maxNotes === 'number'
        ? Math.min(100, Math.max(1, Math.round(config.maxNotes)))
        : DEFAULT_AGENT_CONFIG.maxNotes,
    apiKey: config?.apiKey ?? '',
  }
}

async function loadConfig(): Promise<AgentConfig> {
  try {
    const raw = await readFile(configPath(), 'utf8')
    const persisted = JSON.parse(raw) as Partial<PersistedConfig>
    const apiKey = persisted.encryptedApiKey
      ? (secretCodec.decrypt(persisted.encryptedApiKey) ?? memoryApiKey)
      : memoryApiKey
    return normalizeConfig({ ...persisted, apiKey })
  } catch {
    return { ...DEFAULT_AGENT_CONFIG, apiKey: memoryApiKey }
  }
}

async function saveConfig(config: AgentConfig): Promise<SaveConfigResult> {
  const normalized = normalizeConfig(config)
  memoryApiKey = normalized.apiKey
  const encryptedApiKey = secretCodec.encrypt(normalized.apiKey)
  const warnings =
    normalized.apiKey.trim() && !encryptedApiKey
      ? ['API Key 本次进程可用，但无法通过 Electron safeStorage 加密保存；重启后需要重新配置 API Key。']
      : []
  const persisted: PersistedConfig = {
    baseUrl: normalized.baseUrl,
    model: normalized.model,
    temperature: normalized.temperature,
    maxNotes: normalized.maxNotes,
    systemPrompt: normalized.systemPrompt,
    ...(encryptedApiKey ? { encryptedApiKey } : {}),
  }

  const targetPath = configPath()
  const temporaryPath = `${targetPath}.tmp`
  await mkdir(path.dirname(targetPath), { recursive: true })
  await writeFile(temporaryPath, `${JSON.stringify(persisted, null, 2)}\n`, 'utf8')
  await rename(temporaryPath, targetPath)
  return { warnings }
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
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  })

  mainWindow.setMenuBarVisibility(false)
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  if (VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(VITE_DEV_SERVER_URL)
  } else {
    mainWindow.loadFile(path.join(RENDERER_DIST, 'index.html'))
  }
}

function requireWorkspaceService(): WorkspaceService {
  if (!workspaceService) throw new Error('工作台正在初始化，请稍后重试。')
  return workspaceService
}

ipcMain.handle('config:get', () => loadConfig())
ipcMain.handle('config:save', async (_event, config: AgentConfig) => {
  if (requireWorkspaceService().isConfigLocked()) {
    throw new Error('任务执行或排队期间不能修改模型配置。')
  }
  return saveConfig(config)
})
ipcMain.handle('workspace:get', () => requireWorkspaceService().getSnapshot())
ipcMain.handle('analysis:enqueue', async (_event, request: AnalysisRequest) => {
  const service = requireWorkspaceService()
  let warnings: string[] = []
  if (!service.isConfigLocked()) {
    const result = await saveConfig(request.config)
    warnings = result.warnings
  }
  return service.enqueueAnalysis({
    ...request,
    config: normalizeConfig(request.config),
  }, warnings)
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
    mainWindow = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

app.whenReady().then(async () => {
  workspaceService = await WorkspaceService.create({
    statePath: workspacePath(),
    secrets: secretCodec,
    onState: (state) => {
      if (mainWindow && !mainWindow.webContents.isDestroyed()) {
        mainWindow.webContents.send('workspace:state', state)
      }
    },
  })
  createWindow()
})
