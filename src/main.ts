import { createApp, nextTick } from 'vue'
import { ElMessageBox } from 'element-plus'
import 'element-plus/es/components/message-box/style/css'

import App from './App.vue'
import { setupApp } from './bootstrap'
import { router } from './router'
import { t } from './locales'
import { registerPwaUpdates } from './startup/pwa-update'
import type { StartupLoading } from './startup/types'
import '@/assets/styles/index.scss'

const app = createApp(App)
const loading: StartupLoading | undefined = window.__APP_STARTUP__
let mounted = false
let disposed = false
let prompting = false
async function confirmAppUpdate(resourceError = false): Promise<boolean> {
  if (prompting) return false
  prompting = true
  const message = resourceError
    ? t(navigator.onLine === false ? 'ui.pageLoadOffline' : 'ui.pageLoadFailed')
    : t('ui.appUpdateMessage')
  try {
    await ElMessageBox.alert(
      message,
      t(resourceError ? 'ui.pageLoadErrorTitle' : 'ui.appUpdateTitle'),
      {
        type: 'info',
        confirmButtonText: t('ui.appUpdateRefresh'),
        closeOnClickModal: false
      }
    )
    return true
  } catch {
    return false
  } finally {
    prompting = false
  }
}

// Let Vue Router abort the failed navigation and keep the previous view mounted.
function onPreloadError() {
  if (!router.currentRoute.value.matched.length) return // startup overlay has its own retry
  void confirmAppUpdate(true).then((accepted) => {
    if (accepted) window.location.reload()
  })
}

if (import.meta.env.PROD) window.addEventListener('vite:preloadError', onPreloadError)

async function start(): Promise<void> {
  try {
    setupApp(app)
    loading?.setMessages({
      loading: t('ui.startupLoading'),
      slow: t('ui.startupSlow'),
      failed: t('ui.startupFailed'),
      retry: t('ui.startupRetry')
    })
    app.mount('#app')
    mounted = true
    await router.isReady()
    await nextTick()
    if (disposed) return
    loading?.complete()
    if (import.meta.env.PROD && import.meta.env.VITE_PWA_ENABLED !== 'false') {
      void registerPwaUpdates(
        new URL(`${import.meta.env.BASE_URL}sw.js`, document.baseURI),
        confirmAppUpdate,
        () => window.location.reload()
      ).catch(() => undefined)
    }
  } catch (error) {
    if (disposed) return
    if (mounted) {
      app.unmount()
      mounted = false
    }
    loading?.fail()
    console.error('[App] Startup failed:', error instanceof Error ? error.message : 'Unknown error')
  }
}
void start()

if (import.meta.hot) {
  import.meta.hot.dispose(() => {
    disposed = true
    if (mounted) {
      app.unmount()
      mounted = false
    }
  })
}
