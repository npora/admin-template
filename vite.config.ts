import { defineConfig, loadEnv } from 'vite'
import { fileURLToPath } from 'node:url'
import { buildOutput } from './build/output.ts'
import { pwaUpdate } from './build/pwa-update.ts'
import { coreConfig } from './build/vite.ts'
export default defineConfig((context) => {
  const root = fileURLToPath(new URL('./', import.meta.url))
  const env = loadEnv(context.mode, root)
  const core = coreConfig(root, context, env)
  return {
    ...core,
    plugins: [
      ...(core.plugins ?? []),
      env.VITE_PWA_ENABLED !== 'false' && pwaUpdate(),
      buildOutput({
        compress: env.VITE_BUILD_COMPRESS !== 'false',
        analyze: env.VITE_BUILD_ANALYZE === 'true'
      })
    ]
  }
})
