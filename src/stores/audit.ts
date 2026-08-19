import { defineStore } from 'pinia'
import { useAuthStore } from './auth'
import type { AuditRecord } from '../types/domain'

export const useAuditStore = defineStore('audit', {
  state: () => ({
    records: [] as AuditRecord[],
  }),
  actions: {
    record(action: string, resource: string, detail?: string): void {
      const auth = useAuthStore()
      const user = auth.user
      if (!user) return
      const ts = Date.now()
      this.records.unshift({
        id: `${ts}-${user.id}-${action}`,
        ts,
        userId: user.id,
        userName: user.name,
        action,
        resource,
        detail,
      })
      if (this.records.length > 1000) this.records.length = 1000
    },
    clear(): void {
      this.records = []
    },
  },
  persist: {
    paths: ['records'],
  },
})
