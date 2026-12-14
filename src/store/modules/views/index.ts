import { computed, nextTick, ref } from 'vue'
import { defineStore } from 'pinia'

export function pageCacheLimit(value?: string) {
  const raw = value?.trim() ?? ''
  const limit = Number(raw)
  return /^\d+$/.test(raw) && Number.isSafeInteger(limit) ? limit : 10
}

interface PageView {
  path: string
  cacheName: string
  keepAlive: boolean
  version: number
  refreshing: boolean
}

export const useViewsStore = defineStore('views', () => {
  const views = ref<PageView[]>([])
  const limit = pageCacheLimit(import.meta.env.VITE_PAGE_CACHE_LIMIT)
  let nextId = 0
  const pendingRefreshes = new Map<string, Promise<void>>()

  const cachedViews = computed(() =>
    views.value.filter((view) => view.keepAlive && !view.refreshing).map((view) => view.cacheName)
  )

  function findView(path: string) {
    return views.value.find((view) => view.path === path)
  }

  function trackView(path: string, keepAlive: boolean): void {
    const existing = findView(path)
    // 最近访问的页面排在末尾。只保留指定数量的非活跃缓存，标签由 tabs 独立维护。
    const retained = views.value.filter((view) => view.path !== path && view.keepAlive)
    const evicted = retained.splice(0, Math.max(0, retained.length - limit))
    for (const view of evicted) pendingRefreshes.delete(view.path)
    if (existing) existing.keepAlive = keepAlive
    views.value = [
      ...retained,
      existing ?? {
        path,
        cacheName: `PageView${++nextId}`,
        keepAlive,
        version: 0,
        refreshing: false
      }
    ]
  }

  function getViewName(path: string): string | undefined {
    return findView(path)?.cacheName
  }

  function getViewVersion(path: string): number {
    return findView(path)?.version ?? 0
  }

  function removeView(path: string): void {
    views.value = views.value.filter((view) => view.path !== path)
    pendingRefreshes.delete(path)
  }

  function retainViews(paths: readonly string[]): void {
    const retained = new Set(paths)
    for (const view of views.value) {
      if (!retained.has(view.path)) pendingRefreshes.delete(view.path)
    }
    views.value = views.value.filter((view) => retained.has(view.path))
  }

  function refreshView(path: string): Promise<void> {
    const pending = pendingRefreshes.get(path)
    if (pending) return pending

    const view = findView(path)
    if (!view) return Promise.resolve()

    const refresh = async () => {
      try {
        // 先让 KeepAlive 淘汰旧实例，再用新 key 挂载页面。
        view.refreshing = true
        await nextTick()
        if (!views.value.includes(view)) return
        view.version += 1
        await nextTick()
      } finally {
        view.refreshing = false
      }
    }
    const task = refresh().finally(() => {
      if (pendingRefreshes.get(path) === task) pendingRefreshes.delete(path)
    })
    pendingRefreshes.set(path, task)
    return task
  }

  function clear(): void {
    views.value = []
    pendingRefreshes.clear()
  }

  return {
    views,
    cachedViews,
    trackView,
    getViewName,
    getViewVersion,
    removeView,
    retainViews,
    refreshView,
    clear
  }
})
