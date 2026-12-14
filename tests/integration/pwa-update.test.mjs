import assert from 'node:assert/strict'
import { createTestServer } from '../helpers/environment.mjs'

const server = await createTestServer()
const original = Object.fromEntries(
  ['navigator', 'window', 'document'].map((key) => [
    key,
    Object.getOwnPropertyDescriptor(globalThis, key)
  ])
)

const now = Date.now
let time = now()
const tick = () => new Promise((resolve) => setImmediate(resolve))
try {
  const { registerPwaUpdates } = await server.ssrLoadModule('/src/startup/pwa-update.ts')
  Date.now = () => time
  const url = new URL('https://example.test/admin/sw.js')
  const registration = new EventTarget()
  const serviceWorker = new EventTarget()
  const visibility = new EventTarget()
  const messages = []
  let checks = 0
  let prompts = 0
  let reloads = 0
  let accept
  let poll
  let unlockReload
  let timerCleared = false
  const storage = new Map()
  const lifecycle = new AbortController()
  let lockBusy = false

  registration.update = async () => checks++
  serviceWorker.register = async (script, options) => {
    assert.equal(script.href, url.href)
    assert.deepEqual(options, { updateViaCache: 'none' })
    return registration
  }
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      serviceWorker,
      onLine: true,
      locks: {
        request: async (name, options, callback) => {
          assert.deepEqual(options, { ifAvailable: true })
          if (lockBusy) return callback(null)
          lockBusy = true
          try {
            await callback({ name })
          } finally {
            lockBusy = false
          }
        }
      }
    }
  })
  globalThis.window = Object.assign(new EventTarget(), {
    localStorage: {
      getItem: (key) => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value)
    },
    setTimeout: (callback) => {
      unlockReload = callback
    },
    clearInterval: () => {
      timerCleared = true
    },
    location: { origin: url.origin },
    setInterval: (callback, interval) => {
      assert.equal(interval, 300_000)
      poll = callback
    }
  })
  globalThis.document = visibility
  await registerPwaUpdates(
    url,
    () => {
      prompts++
      return new Promise((resolve) => {
        accept = resolve
      })
    },
    () => reloads++,
    lifecycle.signal
  )

  function install() {
    const worker = new EventTarget()
    registration.installing = worker
    registration.dispatchEvent(new Event('updatefound'))
    worker.state = 'installed'
    registration.waiting = worker
    worker.dispatchEvent(new Event('statechange'))
    return worker
  }

  const initial = install()
  assert.equal(prompts, 0, 'first installation does not prompt')
  registration.active = initial
  registration.waiting = null
  serviceWorker.controller = initial
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  assert.equal(reloads, 0, 'first controller claim does not reload')

  time += 300_000
  visibility.visibilityState = 'hidden'
  await poll()
  assert.equal(checks, 0, 'no background polling')
  visibility.visibilityState = 'visible'
  await Promise.all([poll(), poll()])
  assert.equal(checks, 1, 'only one update in flight')
  window.dispatchEvent(new Event('focus'))
  await tick()
  assert.equal(checks, 1, 'focus is throttled')
  time += 60_000
  navigator.onLine = false
  visibility.dispatchEvent(new Event('visibilitychange'))
  await tick()
  assert.equal(checks, 1, 'offline tabs do not check')
  navigator.onLine = true
  window.dispatchEvent(new Event('online'))
  await tick()
  assert.equal(checks, 2, 'resume online')
  time += 300_000
  lockBusy = true
  await poll()
  lockBusy = false
  assert.equal(checks, 2, 'another tab owns the check')
  const [key] = storage.keys()
  assert.ok(key.includes(url.pathname))
  storage.set(key, String(time))
  await poll()
  assert.equal(checks, 2, 'honor another tab’s timestamp')
  navigator.locks = undefined
  window.localStorage = null
  time += 300_000
  await poll()
  await poll()
  assert.equal(checks, 3, 'in-memory throttle works without locks and storage')

  const dismissed = install()
  dismissed.postMessage = (message) => messages.push(message)
  assert.equal(prompts, 1)
  accept(false)
  await poll()
  assert.equal(prompts, 1, 'dismissing does not repeat the prompt for the same worker')
  assert.equal(messages.length, 0)

  const external = new EventTarget()
  registration.waiting = null
  registration.active = external
  visibility.visibilityState = 'hidden'
  serviceWorker.controller = external
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  assert.equal(prompts, 1, 'defer update prompts while hidden')
  visibility.visibilityState = 'visible'
  visibility.dispatchEvent(new Event('visibilitychange'))
  await tick()
  assert.equal(prompts, 2, 'another tab activating the update still prompts this page')
  assert.equal(reloads, 0)
  accept(false)
  await Promise.resolve()

  const update = install()
  update.postMessage = (message) => messages.push(message)
  assert.equal(prompts, 3)
  assert.equal(messages.length, 0, 'the waiting worker is not activated before confirmation')
  accept(true)
  await Promise.resolve()
  assert.deepEqual(messages, ['SKIP_WAITING'])
  assert.equal(reloads, 0)
  registration.waiting = null
  registration.active = update
  serviceWorker.controller = update
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  serviceWorker.dispatchEvent(new Event('controllerchange'))
  assert.equal(reloads, 1, 'reload exactly once when the confirmed worker takes control')
  unlockReload()
  window.dispatchEvent(new Event('focus'))
  assert.equal(prompts, 4, 'cancelled beforeunload can prompt on a later check')
  assert.equal(reloads, 1, 'no automatic reload after cancellation')
  lifecycle.abort()
  accept(true)
  await tick()
  time += 300_000
  window.dispatchEvent(new Event('focus'))
  await tick()
  assert.equal(timerCleared, true)
  assert.equal(reloads, 1)
  assert.equal(checks, 3, 'disposed tabs stop checking')
} finally {
  Date.now = now
  for (const [key, descriptor] of Object.entries(original)) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor)
    else delete globalThis[key]
  }
  await server.close()
}
