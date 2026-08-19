import { defineStore } from 'pinia'
import type { Permission, User, UserRole } from '../types/domain'
import { ROLE_PERMISSIONS } from '../types/domain'
import { api, isRemoteApiEnabled } from '../services/api'

export const DEMO_ACCOUNTS: Record<string, { password: string; user: User }> = {
  admin: {
    password: 'admin123',
    user: { id: 'u-admin', name: '系统管理员', role: 'admin', organization: '实验室管理中心' },
  },
  operator: {
    password: 'operator123',
    user: { id: 'u-operator', name: '实验操作员', role: 'operator', organization: '结构实验室' },
  },
  viewer: {
    password: 'viewer123',
    user: { id: 'u-viewer', name: '只读访客', role: 'viewer', organization: '结构实验室' },
  },
}

export const useAuthStore = defineStore('auth', {
  state: () => ({
    sessionToken: 'demo-session',
    user: DEMO_ACCOUNTS.operator.user as User | null,
  }),
  getters: {
    isAuthenticated: (state) => Boolean(state.sessionToken && state.user),
    role: (state): UserRole | null => state.user?.role ?? null,
  },
  actions: {
    login(username: string, password: string): boolean {
      const account = DEMO_ACCOUNTS[username.trim().toLowerCase()]
      if (!account || account.password !== password) return false
      this.sessionToken = `demo-${account.user.id}-${Date.now()}`
      this.user = account.user
      return true
    },
    async authenticate(username: string, password: string): Promise<boolean> {
      if (!isRemoteApiEnabled) return this.login(username, password)
      try {
        const session = await api.login(username, password)
        this.sessionToken = session.token
        this.user = session.user
        return true
      } catch {
        return false
      }
    },
    loginAs(role: UserRole): void {
      const account = Object.values(DEMO_ACCOUNTS).find((candidate) => candidate.user.role === role)
      if (!account) return
      this.sessionToken = `demo-${account.user.id}-${Date.now()}`
      this.user = account.user
    },
    logout(): void {
      this.sessionToken = ''
      this.user = null
    },
    can(permission: Permission): boolean {
      const role = this.user?.role
      return role ? ROLE_PERMISSIONS[role].includes(permission) : false
    },
  },
  persist: {
    paths: ['sessionToken', 'user'],
  },
})
