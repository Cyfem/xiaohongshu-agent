import { useEffect, useMemo, useState } from 'react'
import { ConfigPanel } from '@/components/ConfigPanel'
import { ImageLightbox, NoteDetailDialog } from '@/components/NoteDetailDialog'
import { ResultsPanel } from '@/components/ResultsPanel'
import { WorkLog } from '@/components/WorkLog'
import { getAgentApi } from '@/lib/agent-api'
import { DEFAULT_AGENT_CONFIG, EMPTY_WORKSPACE_STATE, type AgentConfig, type WorkspaceState, type XhsNote } from '@/shared/types'

export default function App() {
  const api = useMemo(() => getAgentApi(), [])
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_AGENT_CONFIG)
  const [workspace, setWorkspace] = useState<WorkspaceState>(EMPTY_WORKSPACE_STATE)
  const [configCollapsed, setConfigCollapsed] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)
  const [activeNote, setActiveNote] = useState<XhsNote | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)

  useEffect(() => {
    api.getConfig().then(setConfig).catch(() => setConfig(DEFAULT_AGENT_CONFIG))
    api.getWorkspaceState().then(setWorkspace).catch(() => setWorkspace(EMPTY_WORKSPACE_STATE))
  }, [api])

  useEffect(() => {
    return api.onWorkspaceState(setWorkspace)
  }, [api])

  async function handleSaveConfig() {
    setSavingConfig(true)
    try {
      const result = await api.saveConfig(config)
      const timestamp = new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false })
      setWorkspace((current) => ({
        ...current,
        messages: [
          ...current.messages,
          ...(result.warnings.length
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
              ]),
        ],
      }))
    } finally {
      setSavingConfig(false)
    }
  }

  async function handleSend(query: string) {
    const trimmed = query.trim()
    if (!trimmed) return

    await api.enqueueAnalysis({
      query: trimmed,
      config,
    })
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background text-foreground">
      <ConfigPanel
        collapsed={configCollapsed}
        config={config}
        saving={savingConfig}
        locked={workspace.configLocked}
        onChange={setConfig}
        onSave={handleSaveConfig}
        onToggle={() => setConfigCollapsed((value) => !value)}
      />
      <main className="min-w-0 flex-1">
        <WorkLog
          messages={workspace.messages}
          running={workspace.isRunning}
          onImageClick={setLightbox}
          onNoteClick={setActiveNote}
          onSend={handleSend}
        />
      </main>
      <ResultsPanel
        notes={workspace.notes}
        images={workspace.images}
        onNoteClick={setActiveNote}
        onImageClick={setLightbox}
      />

      <NoteDetailDialog note={activeNote} onClose={() => setActiveNote(null)} onImageClick={setLightbox} />
      <ImageLightbox url={lightbox} onClose={() => setLightbox(null)} />
    </div>
  )
}
