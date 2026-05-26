/// <reference types="vite/client" />

import type { XhsAgentApi } from './shared/types'

declare global {
  interface Window {
    xhsAgent?: XhsAgentApi
  }
}
