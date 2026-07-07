import type { AgentConfig, TaskEvent, WorkImage, XhsNote } from './xhs-agent'

export interface ConfigPanelProps {
  collapsed: boolean
  config: AgentConfig
  saving: boolean
  locked: boolean
  onChange: (config: AgentConfig) => void
  onSave: () => void
  onToggle: () => void
}

export interface WorkLogProps {
  messages: TaskEvent[]
  running: boolean
  onImageClick: (url: string) => void
  onNoteClick: (note: XhsNote) => void
  onSend: (query: string) => Promise<void>
}

export interface ResultsPanelProps {
  notes: XhsNote[]
  images: WorkImage[]
  onNoteClick: (note: XhsNote) => void
  onImageClick: (url: string) => void
}

export interface NoteDetailDialogProps {
  note: XhsNote | null
  onClose: () => void
  onImageClick: (url: string) => void
}

export interface ImageLightboxProps {
  url: string | null
  onClose: () => void
}

export interface NoteCardProps {
  note: XhsNote
  onClick: () => void
}

export interface NoteStatsProps {
  note: XhsNote
}
