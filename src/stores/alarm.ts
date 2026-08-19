import { defineStore } from 'pinia'
import { useAppearanceStore } from './appearance'
import { useAuditStore } from './audit'
import { useAuthStore } from './auth'
import type { AlarmKind, AlarmRecord, AlarmStatus } from '../types/domain'
import { api, isRemoteApiEnabled } from '../services/api'

export type { AlarmRecord, AlarmKind, AlarmStatus }

let throttleMap = new Map<string, number>()

export const useAlarmStore = defineStore('alarm', {
  state: () => ({
    records: [] as AlarmRecord[],
  }),
  actions: {
    /**
     * 同一通道同类告警在 alarmThrottleMs 内去重，避免洪泛
     */
    pushIfNeeded(
      channelId: string,
      channelName: string,
      kind: AlarmKind,
      value: number,
      limit: number,
      source: AlarmRecord['source'] = 'simulation'
    ) {
      const key = `${channelId}:${kind}`
      const now = Date.now()
      const last = throttleMap.get(key) ?? 0
      const throttleMs = useAppearanceStore().alarmThrottleMs
      if (now - last < throttleMs) return
      throttleMap.set(key, now)
      const record: AlarmRecord = {
        id: `${now}-${channelId}-${kind}`,
        ts: now,
        channelId,
        channelName,
        kind,
        value,
        limit,
        status: 'open',
        source,
      }
      this.records.unshift(record)
      if (this.records.length > 500) this.records.length = 500
      const auth = useAuthStore()
      if (isRemoteApiEnabled && auth.sessionToken) {
        void api.createAlarm(auth.sessionToken, record).catch(() => undefined)
      }
    },
    acknowledge(id: string): boolean {
      const auth = useAuthStore()
      if (!auth.can('alarm:ack')) return false
      const record = this.records.find((item) => item.id === id)
      if (!record || record.status !== 'open' || !auth.user) return false
      const now = Date.now()
      record.status = 'acknowledged'
      record.acknowledgedBy = auth.user.name
      record.acknowledgedAt = now
      useAuditStore().record('alarm.acknowledge', `alarm:${id}`, record.channelName)
      return true
    },
    async acknowledgeWithSync(id: string): Promise<boolean> {
      const auth = useAuthStore()
      if (isRemoteApiEnabled) {
        try {
          await api.acknowledgeAlarm(auth.sessionToken, id)
        } catch {
          return false
        }
      }
      return this.acknowledge(id)
    },
    resolve(id: string): boolean {
      const auth = useAuthStore()
      if (!auth.can('alarm:resolve')) return false
      const record = this.records.find((item) => item.id === id)
      if (!record || record.status === 'resolved' || !auth.user) return false
      const now = Date.now()
      record.status = 'resolved'
      record.resolvedBy = auth.user.name
      record.resolvedAt = now
      useAuditStore().record('alarm.resolve', `alarm:${id}`, record.channelName)
      return true
    },
    async resolveWithSync(id: string): Promise<boolean> {
      const auth = useAuthStore()
      if (isRemoteApiEnabled) {
        try {
          await api.resolveAlarm(auth.sessionToken, id)
        } catch {
          return false
        }
      }
      return this.resolve(id)
    },
    clearResolved(): void {
      const auth = useAuthStore()
      if (!auth.can('alarm:resolve')) return
      this.records = this.records.filter((record) => record.status !== 'resolved')
      useAuditStore().record('alarm.clearResolved', 'alarm-history')
    },
    clearThrottle() {
      throttleMap = new Map()
    },
  },
  persist: {
    paths: ['records'],
  },
})
