import { publicRequest, request } from '../client'
import { isNotFoundError } from '../errors/handling'
import { getDynamicRoutes } from './route'
import type { DynamicRoute } from '../types/route'

import type {
  LoginRequest,
  ResetPasswordRequest,
  ChangePasswordRequest,
  LoginResult,
  UserInfoResult,
  AuthenticatorStatus,
  AuthenticatorSetup
} from '../types/auth'

export function login(json: LoginRequest, signal?: AbortSignal) {
  return publicRequest.post<LoginResult>('/auth/login', { json, signal })
}

export function getUserInfo(signal?: AbortSignal) {
  return request.get<UserInfoResult>('/auth/user', { signal })
}

interface SessionInfo {
  user: UserInfoResult
  routes: DynamicRoute[]
}

export async function getSessionInfo(signal?: AbortSignal): Promise<SessionInfo> {
  try {
    return await request.get<SessionInfo>('/auth/session', {
      signal,
      context: { fallbackOnNotFound: true }
    })
  } catch (error) {
    if (signal?.aborted || !isNotFoundError(error)) throw error
    const [user, routes] = await Promise.all([getUserInfo(signal), getDynamicRoutes(signal)])
    return { user, routes }
  }
}

export function resetPassword(json: ResetPasswordRequest, signal?: AbortSignal) {
  return publicRequest.post<null>('/auth/password/reset', {
    json,
    signal,
    context: { silentError: true }
  })
}

export function changePassword(json: ChangePasswordRequest, signal?: AbortSignal) {
  return request.post<null>('/auth/password/change', { json, signal })
}

export function getAuthenticatorStatus(signal?: AbortSignal) {
  return request.get<AuthenticatorStatus>('/auth/totp', { signal })
}
export function setupAuthenticator(password: string, signal?: AbortSignal) {
  return request.post<AuthenticatorSetup>('/auth/totp/setup', { json: { password }, signal })
}
export function enableAuthenticator(password: string, code: string, signal?: AbortSignal) {
  return request.post<null>('/auth/totp/enable', { json: { password, code }, signal })
}
export function disableAuthenticator(password: string, code: string, signal?: AbortSignal) {
  return request.post<null>('/auth/totp/disable', { json: { password, code }, signal })
}

/** 撤销指定旧 Token，使用公共客户端避免影响后续新会话。 */
export async function revokeSession(token: string): Promise<void> {
  await publicRequest.post<null>('/auth/logout', {
    headers: { Authorization: `Bearer ${token}` },
    context: { silentError: true },
    timeout: 5000,
    totalTimeout: 5000
  })
}
