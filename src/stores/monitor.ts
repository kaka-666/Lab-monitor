import { defineStore } from 'pinia'
import type { ChannelConfig } from '../mock/channels'
import { appendPoint, buildInitialSeries, pushPointBounded } from '../utils/series'
import { useAlarmStore } from './alarm'
import { useAppearanceStore } from './appearance'
import { useChannelStore } from './channel'
import { api, isRemoteApiEnabled } from '../services/api'
import { useAuthStore } from './auth'
import type { SampleRecord } from '../types/domain'

function emptySeriesFor(channels: ChannelConfig[]): Record<string, [number, number][]> {
  const out: Record<string, [number, number][]> = {}
  for (const ch of channels) out[ch.id] = []
  return out
}

export const useMonitorStore = defineStore('monitor', {
  state: () => ({
    /** true = 公式模拟；false = 仅接受外部实时数据 */
    useSimulation: true,
    liveConnected: false,
    series: {} as Record<string, [number, number][]>,
    activeIds: [] as string[],
    simRunning: true,
    tick: 0,
    lastUpdate: Date.now(),
    initialized: false,
    receivedPoints: 0,
    droppedPoints: 0,
    lastIngestError: '' as string,
  }),
  actions: {
    resetIngestMetrics() {
      this.receivedPoints = 0
      this.droppedPoints = 0
      this.lastIngestError = ''
    },
    setUseSimulation(on: boolean) {
      if (this.useSimulation === on) return
      this.useSimulation = on
      const channelStore = useChannelStore()
      const channels = channelStore.channels

      if (on) {
        this.liveConnected = false
        this.simRunning = true
        this.initSeries()
        return
      }

      this.simRunning = false
      this.liveConnected = false
      this.series = emptySeriesFor(channels)
      this.tick = 0
      this.lastUpdate = Date.now()
      this.initialized = true
      this.resetIngestMetrics()
      if (!this.activeIds.length) this.activeIds = channels.map((c) => c.id)
    },

    initEmptySeries() {
      const channelStore = useChannelStore()
      const channels = channelStore.channels
      this.series = emptySeriesFor(channels)
      this.tick = 0
      this.lastUpdate = Date.now()
      this.initialized = true
      this.resetIngestMetrics()
      if (!this.activeIds.length) this.activeIds = channels.map((c) => c.id)
    },

    initSeries() {
      const channelStore = useChannelStore()
      const appearance = useAppearanceStore()
      const channels = channelStore.channels
      const step = appearance.sampleIntervalMs
      const n = Math.min(180, appearance.maxPoints)
      const startMs = Date.now() - n * step
      this.series = buildInitialSeries(channels, n, step, startMs)
      this.tick = n
      this.lastUpdate = Date.now()
      this.initialized = true
      this.resetIngestMetrics()
      if (!this.activeIds.length) this.activeIds = channels.map((c) => c.id)
    },

    reinitAfterChannelsChange() {
      if (this.useSimulation) this.initSeries()
      else this.initEmptySeries()
    },

    /** 通道配置未变时仅同步阈值；若 id 集合变化则重建 */
    ensureSeriesShape(channels: ChannelConfig[]) {
      const ids = new Set(channels.map((c) => c.id))
      const keys = Object.keys(this.series)
      const mismatch = keys.length !== ids.size || keys.some((k) => !ids.has(k))
      if (mismatch) {
        if (this.useSimulation) this.initSeries()
        else this.initEmptySeries()
      }
    },

    trimToMaxPoints(maxPoints: number) {
      for (const id of Object.keys(this.series)) {
        const arr = this.series[id]
        while (arr.length > maxPoints) arr.shift()
      }
    },

    checkAlarmsForChannel(ch: ChannelConfig, source: 'simulation' | 'live' = 'simulation') {
      const alarmStore = useAlarmStore()
      const pts = this.series[ch.id]
      if (!pts?.length) return
      const v = pts[pts.length - 1][1]
      if (v > ch.upper) {
        alarmStore.pushIfNeeded(ch.id, ch.name, 'upper', v, ch.upper, source)
      } else if (v < ch.lower) {
        alarmStore.pushIfNeeded(ch.id, ch.name, 'lower', v, ch.lower, source)
      }
    },

    /** 真实数据源：WebSocket / 回放脚本等调用 */
    ingestPoint(channelId: string, ts: number, value: number) {
      if (this.useSimulation) return
      const channelStore = useChannelStore()
      const appearance = useAppearanceStore()
      const ch = channelStore.channels.find((c) => c.id === channelId)
      if (!ch) return

      this.ensureSeriesShape(channelStore.channels)
      const arr = this.series[channelId]
      if (!arr) return

      this.receivedPoints += 1
      this.droppedPoints += pushPointBounded(arr, [ts, value], appearance.maxPoints)
      this.lastUpdate = ts
      this.checkAlarmsForChannel(ch, 'live')
    },

    ingestBatch(points: { channelId: string; ts: number; value: number }[]) {
      for (const point of points) this.ingestPoint(point.channelId, point.ts, point.value)
      const auth = useAuthStore()
      if (isRemoteApiEnabled && auth.sessionToken && points.length) {
        const samples: SampleRecord[] = points.map((point) => ({ ...point, source: 'live' }))
        void api.ingestSamples(auth.sessionToken, samples).catch((error) => {
          this.lastIngestError = error instanceof Error ? error.message : 'Unable to persist live samples'
        })
      }
    },

    tickOnce() {
      if (!this.useSimulation) return
      const channelStore = useChannelStore()
      const appearance = useAppearanceStore()
      const channels = channelStore.channels
      this.ensureSeriesShape(channels)
      this.tick += 1
      const t = Date.now()
      appendPoint(this.series, channels, t, this.tick, appearance.maxPoints)
      this.receivedPoints += channels.length
      this.lastUpdate = t

      const auth = useAuthStore()
      if (isRemoteApiEnabled && auth.sessionToken) {
        const samples: SampleRecord[] = channels.map((channel) => {
          const point = this.series[channel.id].at(-1)
          return { channelId: channel.id, ts: point?.[0] ?? t, value: point?.[1] ?? 0, source: 'simulation' }
        })
        void api.ingestSamples(auth.sessionToken, samples).catch((error) => {
          this.lastIngestError = error instanceof Error ? error.message : 'Unable to persist simulated samples'
        })
      }

      for (const ch of channels) this.checkAlarmsForChannel(ch, 'simulation')
    },

    toggleChannel(id: string, checked: boolean) {
      if (checked) {
        if (!this.activeIds.includes(id)) this.activeIds = [...this.activeIds, id]
      } else {
        this.activeIds = this.activeIds.filter((x) => x !== id)
      }
    },
  },
  persist: {
    paths: ['activeIds', 'simRunning', 'useSimulation'],
  },
})
