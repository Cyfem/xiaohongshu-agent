import type { AgentConfig } from '@/types/xhs-agent'

export function updateConfig(config: AgentConfig, patch: Partial<AgentConfig>) {
  return {
    ...config,
    ...patch,
  }
}
