import { useCallback, useEffect, useMemo, useState } from 'react'
import { getAgentApi } from '@/lib/agent-api'
import { DEFAULT_AGENT_CONFIG, EMPTY_WORKSPACE_STATE } from '@/shared/constant'
import type { AgentConfig, TaskEvent, WorkspaceState, XhsAgentApi, XhsNote } from '@/types/xhs-agent'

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

function useAgentApi() {
  return useMemo(() => getAgentApi(), [])
}

function useWorkspaceState(api: XhsAgentApi) {
  const [workspace, setWorkspace] = useState<WorkspaceState>(EMPTY_WORKSPACE_STATE)

  useEffect(() => {
    api.getWorkspaceState().then(setWorkspace).catch(() => setWorkspace(EMPTY_WORKSPACE_STATE))
  }, [api])

  useEffect(() => {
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

function useAgentConfig(api: XhsAgentApi, appendWorkspaceMessages: (messages: TaskEvent[]) => void) {
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_AGENT_CONFIG)
  const [savingConfig, setSavingConfig] = useState(false)

  useEffect(() => {
    api.getConfig().then(setConfig).catch(() => setConfig(DEFAULT_AGENT_CONFIG))
  }, [api])

  const handleSaveConfig = useCallback(async () => {
    setSavingConfig(true)
    try {
      const result = await api.saveConfig(config)
      const timestamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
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
