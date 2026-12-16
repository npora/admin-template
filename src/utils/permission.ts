export type PermissionValue = string | readonly string[]

export type PermissionMode = 'any' | 'all'

function normalizePermission(value: PermissionValue): string[] {
  if (typeof value === 'string') {
    return value ? [value] : []
  }

  return value.filter(Boolean)
}

export function checkPermission(
  permissions: readonly string[] | ReadonlySet<string>,
  value: PermissionValue,
  mode: PermissionMode = 'any'
): boolean {
  const required = normalizePermission(value)

  if (required.length === 0) {
    return false
  }

  const has = (code: string) =>
    'has' in permissions ? permissions.has(code) : permissions.includes(code)
  if (has('*')) {
    return true
  }

  if (mode === 'all') {
    return required.every(has)
  }

  return required.some(has)
}
