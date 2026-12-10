import { normalizeApiPrefix } from './env'

export const demoEnabled = import.meta.env.VITE_DEMO_ENABLED === 'true'

export const appConfig = {
  title: import.meta.env.VITE_APP_TITLE?.trim() || 'Npora Admin',
  apiPrefix: normalizeApiPrefix(import.meta.env.VITE_API_PREFIX)
} as const
