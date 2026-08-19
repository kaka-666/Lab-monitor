import { describe, expect, it } from 'vitest'
import { CHANNELS } from '../mock/channels'
import { appendPoint, buildInitialSeries, pushPointBounded } from './series'

describe('buildInitialSeries', () => {
  it('creates one array per channel with correct length', () => {
    const start = 1_700_000_000_000
    const series = buildInitialSeries(CHANNELS, 20, 1000, start)
    expect(Object.keys(series).length).toBe(CHANNELS.length)
    for (const ch of CHANNELS) {
      expect(series[ch.id].length).toBe(20)
      expect(series[ch.id][0][0]).toBe(start)
    }
  })
})

describe('appendPoint', () => {
  it('appends and trims to maxPoints', () => {
    const start = Date.now() - 5 * 1000
    const series = buildInitialSeries(CHANNELS, 3, 1000, start)
    const max = 5
    let tick = 100
    for (let i = 0; i < 12; i++) {
      appendPoint(series, CHANNELS, Date.now() + i, tick++, max)
    }
    for (const ch of CHANNELS) {
      expect(series[ch.id].length).toBe(max)
    }
  })
})

describe('pushPointBounded', () => {
  it('trims overflow in one bounded operation and returns its count', () => {
    const points: [number, number][] = [[1, 1], [2, 2], [3, 3]]
    expect(pushPointBounded(points, [4, 4], 2)).toBe(2)
    expect(points).toEqual([[3, 3], [4, 4]])
  })
})
