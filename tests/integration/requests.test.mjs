import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createStubRouter,
  createTestServer,
  installMemoryStorage,
  waitFor
} from '../helpers/environment.mjs'

test('business clients unwrap once over Fetch, preserve metadata and reject invalid protocols', async (t) => {
  installMemoryStorage()
  const server = await createTestServer()
  t.after(() => server.close())
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })
  const calls = []
  let body = { code: 0, message: 'success', data: { code: 7, data: 'nested DTO' } }
  globalThis.fetch = async (input, init) => {
    calls.push({ url: String(input), init })
    return Response.json(body, { headers: { 'x-request-id': 'request-test' } })
  }
  const load = (path) => server.ssrLoadModule(`/src/${path}`)
  const { request, publicRequest } = await load('api/client.ts')
  const { tokenStorage } = await load('api/auth/token-storage.ts')
  const { setRequestErrorHandler, handleRequestError } = await load('api/errors/handling.ts')
  const failures = []
  const stop = setRequestErrorHandler((error, context) => failures.push({ error, context }))
  t.after(stop)
  tokenStorage.set('test-token')

  assert.deepEqual(await request.get('/example', { query: { page: 2 } }), body.data)
  assert.ok(calls[0].url.endsWith('/api/example?page=2'))
  assert.equal(new Headers(calls[0].init.headers).get('authorization'), 'Bearer test-token')
  assert.equal(calls[0].init.cache, 'no-store')
  const response = await request.getResponse('/example')
  assert.deepEqual(response.data, body.data)
  assert.equal(response.status, 200)
  assert.equal(response.headers.get('x-request-id'), 'request-test')
  assert.deepEqual(await response.raw.json(), body)

  const { login } = await load('api/modules/auth.ts')
  body = { code: 0, message: 'success', data: { token: 'new-token' } }
  assert.deepEqual(await login({ username: 'admin', password: '123456' }), body.data)
  assert.deepEqual(JSON.parse(calls.at(-1).init.body), { username: 'admin', password: '123456' })
  assert.equal(new Headers(calls.at(-1).init.headers).get('authorization'), null)

  for (const invalid of [
    null,
    [],
    {},
    { code: true, message: 'ok', data: {} },
    { code: 0, data: {} }
  ]) {
    body = invalid
    const before = calls.length
    await assert.rejects(request.get('/invalid'), (error) => error.code === 'API_RESPONSE_INVALID')
    assert.equal(calls.length - before, 1, 'invalid contracts must not be retried')
  }
  body = { code: 10001, message: '名称已经存在', data: null }
  const before = calls.length
  const failure = await request
    .put('/business', { json: {}, extensions: { retry: 0 } })
    .catch((e) => e)
  assert.equal(failure.code, 10001)
  assert.equal(failure.message, '名称已经存在')
  assert.equal(calls.length - before, 1)
  const noticeCount = failures.length
  handleRequestError(failure)
  assert.equal(failures.length, noticeCount, 'catch handlers must not report an error twice')
  await assert.rejects(publicRequest.post('/business', { context: { silentError: true } }))
  assert.equal(failures.at(-1).context.authenticated, false)
  assert.equal(failures.at(-1).context.silent, true)
})

test('read retries settle once while writes and cancelled requests never replay', async (t) => {
  installMemoryStorage()
  const server = await createTestServer()
  t.after(() => server.close())
  const originalFetch = globalThis.fetch
  t.after(() => {
    globalThis.fetch = originalFetch
  })
  const { request } = await server.ssrLoadModule('/src/api/client.ts')
  const { setRequestErrorHandler, isCancelledRequest } = await server.ssrLoadModule(
    '/src/api/errors/handling.ts'
  )
  const failures = []
  t.after(setRequestErrorHandler((error) => failures.push(error)))
  let calls = 0
  globalThis.fetch = async () => {
    calls += 1
    return calls === 1
      ? Response.json({ message: 'temporary' }, { status: 503 })
      : Response.json({ code: 0, message: 'success', data: 'recovered' })
  }
  assert.equal(
    await request.get('/retry', { extensions: { retry: { delay: 0, jitter: false } } }),
    'recovered'
  )
  assert.equal(calls, 2)
  assert.equal(failures.length, 0, 'a recovered read must not display a transient failure')

  for (const method of ['post', 'put', 'patch', 'delete']) {
    for (const networkFailure of [false, true]) {
      calls = 0
      globalThis.fetch = async () => {
        calls += 1
        if (networkFailure) throw new TypeError('connection closed')
        return Response.json({ message: 'temporary' }, { status: 503 })
      }
      const before = failures.length
      await assert.rejects(request[method]('/write', { json: { value: 1 } }))
      assert.equal(calls, 1, `${method} must not replay after a transport failure`)
      assert.equal(failures.length, before + 1, 'report each final failure once')
    }
  }

  calls = 0
  const controller = new AbortController()
  globalThis.fetch = async () => {
    calls += 1
    setTimeout(() => controller.abort(), 0)
    return Response.json({ message: 'temporary' }, { status: 503 })
  }
  await assert.rejects(
    request.get('/cancel-retry', {
      signal: controller.signal,
      extensions: { retry: { delay: 100, jitter: false } }
    }),
    isCancelledRequest
  )
  await new Promise((resolve) => setTimeout(resolve, 150))
  assert.equal(calls, 1, 'cancellation during retry delay must prevent another dispatch')
})

test('session resets stop in-flight login and both legacy session reads without cancelling the replacement', async (t) => {
  installMemoryStorage()
  const server = await createTestServer()
  t.after(() => server.close())
  const load = (path) => server.ssrLoadModule('/src/' + path)
  const { getSession } = await load('services/session.ts')
  const { constantRoutes } = await load('router/routes/constant.ts')
  const { tokenStorage } = await load('api/auth/token-storage.ts')
  const { isCancelledRequest } = await load('api/errors/handling.ts')
  const session = getSession(createStubRouter(constantRoutes))
  const pending = []
  const calls = []
  const ok = (data) => Response.json({ code: 0, message: 'ok', data })
  t.mock.method(globalThis, 'fetch', async (input, init) => {
    const path = new URL(input, 'https://example.invalid').pathname
    calls.push(path)
    if (path.endsWith('/auth/session')) {
      if (new Headers(init.headers).get('authorization') === 'Bearer replacement')
        return ok({ user: { id: 2, roles: [], permissions: [] }, routes: [] })
      return Response.json({}, { status: 404 })
    }
    pending.push(init.signal)
    return new Promise((_, reject) =>
      init.signal.addEventListener('abort', () => reject(init.signal.reason), { once: true })
    )
  })
  const login = assert.rejects(
    session.signIn({ username: 'fixture', password: 'placeholder' }),
    isCancelledRequest
  )
  await waitFor(() => pending.length === 1)
  session.clearSession()
  assert.equal(pending[0].aborted, true)
  await login
  tokenStorage.set('previous')
  const stale = assert.rejects(session.initialize(), isCancelledRequest)
  await waitFor(() => pending.length === 3)
  tokenStorage.set('replacement')
  const fresh = session.initialize()
  assert.ok(pending.every((signal) => signal.aborted))
  await stale
  assert.equal(await fresh, true)
  assert.equal(tokenStorage.get(), 'replacement')
  assert.deepEqual(calls, [
    '/api/auth/login',
    '/api/auth/session',
    '/api/auth/user',
    '/api/auth/routes',
    '/api/auth/session'
  ])
})

test('login handles retry-after, HTTP and business TOTP codes without replay', async (t) => {
  installMemoryStorage()
  const server = await createTestServer()
  t.after(() => server.close())
  const { login } = await server.ssrLoadModule('/src/api/modules/auth.ts')
  const { getRetryDeadline, requiresAuthenticator } = await server.ssrLoadModule(
    '/src/api/errors/handling.ts'
  )
  const now = Date.UTC(2026, 0, 1)
  let calls = 0
  let response
  t.mock.method(globalThis, 'fetch', async () => {
    calls++
    return response
  })
  for (const [status, code, retry, delay, totp] of [
    [429, 429, '60', 60000, false],
    [429, 429, new Date(now + 5000).toUTCString(), 5000, false],
    [429, 429, 'invalid', 0, false],
    [429, 429, '0', 0, false],
    [401, 10003, '60', 0, true],
    [200, '10003', '60', 0, true]
  ]) {
    response = Response.json(
      { code, message: 'fixture', data: null },
      { status, headers: { 'retry-after': retry } }
    )
    const before = calls
    await assert.rejects(login({ username: 'fixture', password: 'placeholder' }), (error) => {
      assert.equal(getRetryDeadline(error, now), delay ? now + delay : 0)
      assert.equal(requiresAuthenticator(error), totp)
      return true
    })
    assert.equal(calls, before + 1)
  }
})
