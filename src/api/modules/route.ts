import { request } from '../client'

import type { DynamicRoute } from '../types/route'

export function getDynamicRoutes(signal?: AbortSignal) {
  return request.get<DynamicRoute[]>('/auth/routes', { signal })
}
