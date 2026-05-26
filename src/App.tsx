import { useEffect, useMemo, useState } from 'react'
import { ConfigPanel } from '@/components/ConfigPanel'
import { ImageLightbox, NoteDetailDialog } from '@/components/NoteDetailDialog'
import { ResultsPanel } from '@/components/ResultsPanel'
import { WorkLog } from '@/components/WorkLog'
import { getAgentApi } from '@/lib/agent-api'
import { INITIAL_TASK_EVENTS, MOCK_IMAGES, MOCK_NOTES } from '@/shared/mock-data'
import { DEFAULT_AGENT_CONFIG, type AgentConfig, type TaskEvent, type XhsNote } from '@/shared/types'

export default function App() {
  const api = useMemo(() => getAgentApi(), [])
  const [config, setConfig] = useState<AgentConfig>(DEFAULT_AGENT_CONFIG)
  const [messages, setMessages] = useState<TaskEvent[]>(INITIAL_TASK_EVENTS)
  const [notes, setNotes] = useState<XhsNote[]>(MOCK_NOTES)
  const [images, setImages] = useState<string[]>(MOCK_IMAGES.map((image) => image.url))
  const [configCollapsed, setConfigCollapsed] = useState(false)
  const [savingConfig, setSavingConfig] = useState(false)
  const [activeNote, setActiveNote] = useState<XhsNote | null>(null)
  const [lightbox, setLightbox] = useState<string | null>(null)

  useEffect(() => {
    api.getConfig().then(setConfig).catch(() => setConfig(DEFAULT_AGENT_CONFIG))
  }, [api])

  useEffect(() => {
    return api.onTaskEvent((event) => {
      setMessages((current) => [...current, event])

      if (event.notes?.length) {
        setNotes(event.notes)
      }

      if (event.images?.length) {
        setImages(event.images.map((image) => image.url))
      }
    })
  }, [api])

  async function handleSaveConfig() {
    setSavingConfig(true)
    try {
      await api.saveConfig(config)
      setMessages((current) => [
        ...current,
        {
          taskId: 'config',
          role: 'system',
          text: '配置已保存。API Key 会优先使用 Electron safeStorage 加密保存。',
          status: 'done',
          timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }),
        },
      ])
    } finally {
      setSavingConfig(false)
    }
  }

  async function handleSend(query: string) {
    const trimmed = query.trim()
    if (!trimmed) return

    setMessages((current) => [
      ...current,
      {
        taskId: 'local',
        role: 'user',
        text: trimmed,
        status: 'done',
        timestamp: new Date().toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false }),
      },
    ])

    await api.startAnalysis({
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
        onChange={setConfig}
        onSave={handleSaveConfig}
        onToggle={() => setConfigCollapsed((value) => !value)}
      />
      <main className="min-w-0 flex-1">
        <WorkLog messages={messages} onImageClick={setLightbox} onNoteClick={setActiveNote} onSend={handleSend} />
      </main>
      <ResultsPanel notes={notes} images={images} onNoteClick={setActiveNote} onImageClick={setLightbox} />

      <NoteDetailDialog note={activeNote} onClose={() => setActiveNote(null)} onImageClick={setLightbox} />
      <ImageLightbox url={lightbox} onClose={() => setLightbox(null)} />
    </div>
  )
}
