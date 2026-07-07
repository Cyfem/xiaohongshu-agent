/** 旧导入路径兼容出口；新代码优先从 `src/types/**` 和 `src/shared/constant` 导入。 */
export type {
  AgentConfig,
  AnalysisRequest,
  WorkImage,
  XhsLoginQrStatus,
  XhsLoginQrCode,
  XhsComment,
  XhsNote,
  TaskStatus,
  TaskEvent,
  TaskEventPatch,
  QueuedTaskState,
  WorkspaceState,
  SaveConfigResult,
  XhsAgentApi,
} from '../types/xhs-agent'

export type {
  ConfigPanelProps,
  WorkLogProps,
  ResultsPanelProps,
  NoteDetailDialogProps,
  ImageLightboxProps,
  NoteCardProps,
  NoteStatsProps,
} from '../types/components'

export { DEFAULT_AGENT_CONFIG, EMPTY_WORKSPACE_STATE } from './constant'
