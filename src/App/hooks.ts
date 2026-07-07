import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAgentApi } from '@/lib/agent-api'
import { DEFAULT_AGENT_CONFIG, EMPTY_WORKSPACE_STATE } from '@/shared/constant'
import type { AgentConfig, TaskEvent, WorkspaceState, XhsAgentApi, XhsNote } from '@/types/xhs-agent'

/** 聚合 App 页面需要的 Agent API、workspace、配置和弹窗状态。 */
export function useAppController() {
  const api = useAgentApi()
  const { appendWorkspaceMessages, workspace } = useWorkspaceState(api)
  const { config, handleSaveConfig, savingConfig, setConfig } = useAgentConfig(api, appendWorkspaceMessages)
  const handleSend = useAnalysisSubmit(api, config)
  const { configCollapsed, toggleConfigCollapsed } = useConfigPanelState()
  const { activeNote, closeActiveNote, setActiveNote } = useNoteDialogState()
  const { closeLightbox, lightbox, setLightbox } = useImageLightboxState()

  return {
    activeNote,
    closeActiveNote,
    closeLightbox,
    config,
    configCollapsed,
    handleSaveConfig,
    handleSend,
    lightbox,
    savingConfig,
    setActiveNote,
    setConfig,
    setLightbox,
    toggleConfigCollapsed,
    workspace,
  }
}

/** 稳定持有当前运行环境可用的 Agent API，避免 effect 因引用变化重复订阅。 */
function useAgentApi() {
  return useMemo(() => getAgentApi(), [])
}

/** 管理 workspace 初始快照、实时订阅和本地系统消息追加。 */
function useWorkspaceState(api: XhsAgentApi) {
  const [workspace, setWorkspace] = useState<WorkspaceState>(EMPTY_WORKSPACE_STATE)

  useEffect(() => {
    // 初始加载失败时仍给 UI 一个完整空状态，避免组件处理半初始化数据。
    api.getWorkspaceState().then(setWorkspace).catch(() => setWorkspace(EMPTY_WORKSPACE_STATE))
  }, [api])

  useEffect(() => {
    // 订阅返回的清理函数直接交给 React，用于卸载时释放 preload listener。
    return api.onWorkspaceState(setWorkspace)
  }, [api])

  const appendWorkspaceMessages = useCallback((messages: TaskEvent[]) => {
    setWorkspace((current) => ({
      ...current,
      messages: [...current.messages, ...messages],
    }))
  }, [])

  return {
    appendWorkspaceMessages,
    workspace,
  }
}

/** 管理 Agent 配置加载、保存状态和 safeStorage warning 的工作台提示。 */
function useAgentConfig(api: XhsAgentApi, appendWorkspaceMessages: (messages: TaskEvent[]) => void) {
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_AGENT_CONFIG)
  const [savingConfig, setSavingConfig] = useState(false)

  useEffect(() => {
    // 配置读取失败时继续使用默认值，保存行为仍由主进程决定是否可用。
    api.getConfig().then(setConfig).catch(() => setConfig(DEFAULT_AGENT_CONFIG))
  }, [api])

  const handleSaveConfig = useCallback(async () => {
    setSavingConfig(true)
    try {
      const result = await api.saveConfig(config)
      const timestamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
      // 配置保存反馈是本地系统消息；任务消息仍以后续 workspace 订阅为准。
      appendWorkspaceMessages(
        result.warnings.length
          ? result.warnings.map((warning) => ({
              eventId: crypto.randomUUID(),
              taskId: 'config',
              role: 'system' as const,
              text: warning,
              status: 'warning' as const,
              timestamp,
            }))
          : [
              {
                eventId: crypto.randomUUID(),
                taskId: 'config',
                role: 'system' as const,
                text: '配置已保存。API Key 会优先使用 Electron safeStorage 加密保存。',
                status: 'done' as const,
                timestamp,
              },
            ],
      )
    } finally {
      setSavingConfig(false)
    }
  }, [api, appendWorkspaceMessages, config])

  return {
    config,
    handleSaveConfig,
    savingConfig,
    setConfig,
  }
}

/** 将用户输入裁剪后提交到主进程队列，空输入不触发任务。 */
function useAnalysisSubmit(api: XhsAgentApi, config: AgentConfig) {
  return useCallback(
    async (query: string) => {
      const trimmed = query.trim()
      if (!trimmed) return

      await api.enqueueAnalysis({
        query: trimmed,
        config,
      })
    },
    [api, config],
  )
}

/** 隔离配置面板折叠态，避免 App 组件直接维护 UI 细节。 */
function useConfigPanelState() {
  const [configCollapsed, setConfigCollapsed] = useState(false)

  const toggleConfigCollapsed = useCallback(() => {
    setConfigCollapsed((value) => !value)
  }, [])

  return {
    configCollapsed,
    toggleConfigCollapsed,
  }
}

/** 管理笔记详情弹窗当前选中的笔记。 */
function useNoteDialogState() {
  const [activeNote, setActiveNote] = useState<XhsNote | null>(null)

  const closeActiveNote = useCallback(() => {
    setActiveNote(null)
  }, [])

  return {
    activeNote,
    closeActiveNote,
    setActiveNote,
  }
}

/** 管理图片预览浮层当前打开的图片地址。 */
function useImageLightboxState() {
  const [lightbox, setLightbox] = useState<string | null>(null)

  const closeLightbox = useCallback(() => {
    setLightbox(null)
  }, [])

  return {
    closeLightbox,
    lightbox,
    setLightbox,
  }
}
