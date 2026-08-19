import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { CHANNELS } from '../mock/channels'
import { useChannelStore } from './channel'
import { useMonitorStore } from './monitor'

describe('useMonitorStore live ingest', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    const channel = useChannelStore()
    channel.channels = structuredClone(CHANNELS)
  })

  it('ingestPoint appends only when useSimulation is false', () => {
    const monitor = useMonitorStore()
    monitor.setUseSimulation(false)
    const ts = Date.now()
    monitor.ingestPoint('ch1', ts, 55.5)
    expect(monitor.series.ch1.length).toBe(1)
    expect(monitor.series.ch1[0]).toEqual([ts, 55.5])

    monitor.$patch({ useSimulation: true })
    monitor.ingestPoint('ch1', ts + 1, 60)
    expect(monitor.series.ch1.length).toBe(1)
    expect(monitor.series.ch1[0][1]).toBe(55.5)
  })
})
