import type { AgentConfig } from '@/types/xhs-agent'

/** 以不可变方式合并配置局部 patch，避免表单控件直接改写父级状态对象。 */
export function updateConfig(config: AgentConfig, patch: Partial<AgentConfig>) {
  return {
    ...config,
    ...patch,
  }
}
