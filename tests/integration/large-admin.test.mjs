import assert from 'node:assert/strict'
import { createPinia, setActivePinia } from 'pinia'
import {
  createTestServer,
  createStubRouter,
  installMemoryStorage
} from '../helpers/environment.mjs'
import { coreConfig } from '../../build/vite.ts'

for (const strip of [undefined, 'false', 'true']) {
  const config = coreConfig(
    process.cwd(),
    { mode: 'development', command: 'serve' },
    { VITE_API_STRIP_PREFIX: strip }
  )
  const [[pattern, proxy]] = Object.entries(config.server.proxy)
  assert.ok(!new RegExp(pattern).test('/apix/auth/login'))
  for (const suffix of ['/auth/login', '/system/users?page=2', '?a=1', '']) {
    assert.equal(
      proxy.rewrite('/api' + suffix),
      strip === 'true' ? (suffix.startsWith('/') ? suffix : '/' + suffix) : '/api' + suffix
    )
  }
}

installMemoryStorage()
const server = await createTestServer()
try {
  setActivePinia(createPinia())
  const load = (path) => server.ssrLoadModule('/src/' + path)
  const permissions = (await load('store/modules/permission/index.ts')).usePermissionStore()
  const views = (await load('store/modules/views/index.ts')).useViewsStore()
  const tabs = (await load('store/modules/tabs/index.ts')).useTabsStore()
  const { hasPermission } = (await load('composables/usePermission.ts')).usePermission()
  const routes = Array.from({ length: 500 }, (_, i) => ({
    path: '/group' + i,
    meta: { title: 'Group ' + i, alwaysShow: true },
    children: [{ path: 'page', component: {}, meta: { title: 'Page ' + i } }]
  }))
  const router = createStubRouter(routes)
  permissions.setRoutes(routes)
  const groups = permissions.menus.filter((m) => m.path.startsWith('/group'))
  assert.equal(groups.length, 500)
  assert.equal(groups.flatMap((m) => m.children).length, 500)
  permissions.setPermissions(Array.from({ length: 2000 }, (_, i) => 'item:' + i))
  permissions.setReady(true)
  for (let i = 0; i < 1000; i++) {
    const path = '/group' + (i % 500) + '/page'
    await router.push(path)
    assert.equal(router.currentRoute.value.matched.length, 2)
    assert.ok(hasPermission(['item:' + i, 'item:' + (i + 1000)], 'all'))
    if (i % 100 === 0) tabs.removeAllTabs()
    tabs.addTab({ path, title: path })
    views.trackView(path, true)
    assert.ok(views.cachedViews.length <= 11)
  }
  assert.equal(tabs.tabs.length, 100)
  tabs.removeAllTabs()
  assert.equal(views.views.length, 0)
  permissions.setPermissions([])
  assert.equal(hasPermission('item:1999'), false)
  permissions.reset()
  assert.equal(
    permissions.menus.some((m) => m.path.startsWith('/group')),
    false
  )
} finally {
  await server.close()
}
