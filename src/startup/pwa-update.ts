const CHECK_INTERVAL = 5 * 60_000
const RESUME_INTERVAL = 60_000

export async function registerPwaUpdates(
  url: URL,
  confirmUpdate: () => Promise<boolean>,
  reload: () => void,
  signal?: AbortSignal
): Promise<void> {
  if (signal?.aborted || !('serviceWorker' in navigator) || url.origin !== window.location.origin)
    return
  const serviceWorker = navigator.serviceWorker
  let pageController = serviceWorker.controller
  let registration: ServiceWorkerRegistration
  try {
    registration = await serviceWorker.register(url, { updateViaCache: 'none' })
  } catch (error) {
    if (navigator.onLine !== false) throw error
    window.addEventListener(
      'online',
      () => void registerPwaUpdates(url, confirmUpdate, reload, signal).catch(() => undefined),
      { once: true, signal }
    )
    return
  }
  if (signal?.aborted) return
  const prompted = new WeakSet<ServiceWorker>()
  const checkKey = `npora:pwa:check:${url.pathname}`
  let lastCheck = Date.now()
  let confirming = false
  let waitingForControl = false
  let reloading = false
  let checking = false

  function reloadOnce() {
    if (signal?.aborted || reloading) return
    reloading = true
    // 用户可在 beforeunload 中保留表单。页面仍存活时允许下次检查重新提示。
    window.setTimeout(() => {
      waitingForControl = false
      reloading = false
      if (serviceWorker.controller) prompted.delete(serviceWorker.controller)
    }, 1000)
    reload()
  }

  async function promptUpdate(worker: ServiceWorker) {
    if (signal?.aborted || reloading || waitingForControl || confirming || prompted.has(worker))
      return
    prompted.add(worker)
    confirming = true
    try {
      if (!(await confirmUpdate()) || signal?.aborted) return
      const nextWorker = registration.waiting
      if (!nextWorker) {
        reloadOnce()
        return
      }
      waitingForControl = true
      nextWorker.postMessage('SKIP_WAITING')
    } finally {
      confirming = false
    }
  }

  function detectUpdate() {
    if (document.visibilityState === 'hidden') return
    if (registration.active && registration.waiting) {
      void promptUpdate(registration.waiting)
    } else if (
      pageController &&
      serviceWorker.controller &&
      serviceWorker.controller !== pageController
    ) {
      void promptUpdate(serviceWorker.controller)
    }
  }

  function controllerChanged() {
    const controller = serviceWorker.controller
    if (!controller) return
    if (waitingForControl) {
      reloadOnce()
      return
    }
    // 首次安装只记录接管页面的 Worker，之后其他标签页激活新版也需要确认。
    if (!pageController) pageController = controller
    detectUpdate()
  }

  function observeInstallingWorker() {
    const installing = registration.installing
    if (!installing) return
    installing.addEventListener(
      'statechange',
      function stateChanged() {
        if (installing.state === 'installed') detectUpdate()
        if (installing.state === 'installed' || installing.state === 'redundant') {
          installing.removeEventListener('statechange', stateChanged)
        }
      },
      { signal }
    )
  }

  // 隐私模式下可能无法访问存储，仍然保留当前标签页的检查时间。
  function claimCheck(interval: number) {
    const now = Date.now()
    let shared = 0
    try {
      shared = Number(window.localStorage.getItem(checkKey))
    } catch {
      // 站点存储被禁用。
    }
    if (shared > lastCheck && shared <= now) lastCheck = shared
    if (now >= lastCheck && now - lastCheck < interval) return false
    lastCheck = now
    try {
      window.localStorage.setItem(checkKey, String(now))
    } catch {
      // 存储配额不足时仅保留内存记录。
    }
    return true
  }

  async function check(interval: number) {
    if (signal?.aborted || reloading || document.visibilityState === 'hidden') return
    detectUpdate()
    if (checking || navigator.onLine === false) return
    checking = true

    async function update() {
      if (signal?.aborted || document.visibilityState === 'hidden') return
      if (!claimCheck(interval)) return
      try {
        await registration.update()
        detectUpdate()
      } catch {
        // 网络短暂不可用，保留当前页面，恢复后重试。
      }
    }

    try {
      // 同一站点的多个标签页共享检查时间，只有获得锁的标签页发起请求。
      if (navigator.locks) {
        await navigator.locks.request(checkKey, { ifAvailable: true }, (lock) => {
          if (lock) return update()
        })
      } else {
        await update()
      }
    } catch {
      // 部分浏览器的隐私策略禁用 Web Locks。
      await update()
    } finally {
      checking = false
    }
  }

  const resume = () => check(RESUME_INTERVAL)
  serviceWorker.addEventListener('controllerchange', controllerChanged, { signal })
  registration.addEventListener('updatefound', observeInstallingWorker, { signal })
  observeInstallingWorker()
  controllerChanged()
  detectUpdate()
  document.addEventListener('visibilitychange', resume, { signal })
  window.addEventListener('focus', resume, { signal })
  window.addEventListener('online', resume, { signal })
  const timer = window.setInterval(() => check(CHECK_INTERVAL), CHECK_INTERVAL)
  signal?.addEventListener('abort', () => window.clearInterval(timer), { once: true })
}
