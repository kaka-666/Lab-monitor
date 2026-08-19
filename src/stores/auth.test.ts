import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from './auth'

describe('useAuthStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('authenticates a known demo account and exposes its permissions', () => {
    const auth = useAuthStore()
    auth.logout()

    expect(auth.login('operator', 'operator123')).toBe(true)
    expect(auth.user?.role).toBe('operator')
    expect(auth.can('channel:write')).toBe(true)
    expect(auth.can('audit:read')).toBe(false)
  })

  it('rejects invalid credentials and keeps the user signed out', () => {
    const auth = useAuthStore()
    auth.logout()

    expect(auth.login('viewer', 'wrong-password')).toBe(false)
    expect(auth.isAuthenticated).toBe(false)
  })
})
