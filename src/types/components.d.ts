import type { AgentConfig, TaskEvent, WorkImage, XhsNote } from './xhs-agent'

/** 配置面板的跨模块 props 契约，组件本身不持有配置事实来源。 */
export interface ConfigPanelProps {
  collapsed: boolean
  config: AgentConfig
  saving: boolean
  locked: boolean
  onChange: (config: AgentConfig) => void
  onSave: () => void
  onToggle: () => void
}

/** 工作台消息流和输入框组件的 props 契约。 */
export interface WorkLogProps {
  messages: TaskEvent[]
  running: boolean
  onImageClick: (url: string) => void
  onNoteClick: (note: XhsNote) => void
  onSend: (query: string) => Promise<void>
}

/** 右侧结果面板展示精选笔记和图片时使用的 props 契约。 */
export interface ResultsPanelProps {
  notes: XhsNote[]
  images: WorkImage[]
  onNoteClick: (note: XhsNote) => void
  onImageClick: (url: string) => void
}

/** 笔记详情弹窗的 props 契约，打开状态由 `note` 是否为空控制。 */
export interface NoteDetailDialogProps {
  note: XhsNote | null
  onClose: () => void
  onImageClick: (url: string) => void
}

/** 图片预览浮层的 props 契约，打开状态由 `url` 是否为空控制。 */
export interface ImageLightboxProps {
  url: string | null
  onClose: () => void
}

/** 可复用笔记卡片的 props 契约。 */
export interface NoteCardProps {
  note: XhsNote
  onClick: () => void
}

/** 复用笔记互动指标展示时使用的 props 契约。 */
export interface NoteStatsProps {
  note: XhsNote
}
