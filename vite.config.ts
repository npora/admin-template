import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import { pwaUpdate } from './build/pwa-update.ts'
import { coreConfig } from './build/vite.ts'
export default defineConfig((context) => {
  const root = fileURLToPath(new URL('./', import.meta.url))
  const env = loadEnv(context.mode, root)
  const core = coreConfig(root, context, env)
  if (env.VITE_PWA_ENABLED === 'false') return core
  return { ...core, plugins: [...(core.plugins ?? []), pwaUpdate()] }
})
