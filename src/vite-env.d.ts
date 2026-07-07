/// <reference types="vite/client" />

import type { XhsAgentApi } from './types/xhs-agent'

declare global {
  interface Window {
    xhsAgent?: XhsAgentApi
  }
}
