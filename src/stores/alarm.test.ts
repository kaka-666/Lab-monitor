import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAppearanceStore } from './appearance'
import { useAlarmStore } from './alarm'

function push(
  alarm: ReturnType<typeof useAlarmStore>,
  channelId: string,
  kind: 'upper' | 'lower' = 'upper'
) {
  alarm.pushIfNeeded(channelId, `通道 ${channelId}`, kind, 99, 80)
}

describe('alarm pushIfNeeded', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    setActivePinia(createPinia())
    const appearance = useAppearanceStore()
    appearance.alarmThrottleMs = 5000
    const alarm = useAlarmStore()
    alarm.records = []
    alarm.clearThrottle()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('records first breach immediately', () => {
    const alarm = useAlarmStore()
    push(alarm, 'ch1')
    expect(alarm.records.length).toBe(1)
    expect(alarm.records[0].channelId).toBe('ch1')
    expect(alarm.records[0].kind).toBe('upper')
  })

  it('suppresses duplicate within throttle window', () => {
    const alarm = useAlarmStore()
    push(alarm, 'ch1')
    vi.advanceTimersByTime(3000)
    push(alarm, 'ch1')
    expect(alarm.records.length).toBe(1)
  })

  it('allows second record after throttle window', () => {
    const alarm = useAlarmStore()
    push(alarm, 'ch1')
    vi.advanceTimersByTime(5000)
    push(alarm, 'ch1')
    expect(alarm.records.length).toBe(2)
  })

  it('throttles per channel and per kind independently', () => {
    const alarm = useAlarmStore()
    push(alarm, 'ch1', 'upper')
    push(alarm, 'ch1', 'lower')
    push(alarm, 'ch2', 'upper')
    expect(alarm.records.length).toBe(3)
  })

  it('respects appearance.alarmThrottleMs', () => {
    useAppearanceStore().alarmThrottleMs = 2000
    const alarm = useAlarmStore()
    push(alarm, 'ch1')
    vi.advanceTimersByTime(1999)
    push(alarm, 'ch1')
    expect(alarm.records.length).toBe(1)
    vi.advanceTimersByTime(1)
    push(alarm, 'ch1')
    expect(alarm.records.length).toBe(2)
  })

  it('caps records at 500', () => {
    const alarm = useAlarmStore()
    for (let i = 0; i < 510; i++) {
      push(alarm, `ch-${i}`)
    }
    expect(alarm.records.length).toBe(500)
  })

  it('acknowledges and resolves an alarm when the operator has permission', () => {
    const alarm = useAlarmStore()
    push(alarm, 'ch1')
    const id = alarm.records[0].id

    expect(alarm.acknowledge(id)).toBe(true)
    expect(alarm.records[0].status).toBe('acknowledged')
    expect(alarm.resolve(id)).toBe(true)
    expect(alarm.records[0].status).toBe('resolved')
  })
})
