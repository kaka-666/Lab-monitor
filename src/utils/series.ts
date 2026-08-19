import type { ChannelConfig } from '../mock/channels'

const TWO_PI = Math.PI * 2

function anomalyPulse(index: number, amplitude: number): number {
  if (index % 60 >= 2) return 0
  const direction = Math.floor(index / 60) % 2 === 0 ? 1 : -1
  return direction * amplitude * 1.8
}

/** 生成初始历史窗口：正弦 + 慢漂移 + 噪声 */
export function buildInitialSeries(
  channels: ChannelConfig[],
  pointCount: number,
  stepMs: number,
  startMs: number
): Record<string, [number, number][]> {
  const out: Record<string, [number, number][]> = {}
  for (const ch of channels) {
    const arr: [number, number][] = []
    for (let i = 0; i < pointCount; i++) {
      const t = startMs + i * stepMs
      const x = i / 40
      const noise = (Math.random() - 0.5) * (ch.amplitude * 0.08)
      const drift = Math.sin(x * 0.05) * (ch.amplitude * 0.12)
      const anomaly = anomalyPulse(i, ch.amplitude)
      const v =
        ch.offset +
        ch.amplitude * Math.sin(x + ch.phase * TWO_PI) * 0.85 +
        drift +
        noise +
        anomaly
      arr.push([t, v])
    }
    out[ch.id] = arr
  }
  return out
}

export function appendPoint(
  series: Record<string, [number, number][]>,
  channels: ChannelConfig[],
  t: number,
  index: number,
  maxPoints: number
): void {
  for (const ch of channels) {
    const arr = series[ch.id]
    const x = index / 40
    const noise = (Math.random() - 0.5) * (ch.amplitude * 0.1)
    const drift = Math.sin(x * 0.05) * (ch.amplitude * 0.12)
    const anomaly = anomalyPulse(index, ch.amplitude)
    const v =
      ch.offset +
      ch.amplitude * Math.sin(x + ch.phase * TWO_PI) * 0.85 +
      drift +
      noise +
      anomaly
    pushPointBounded(arr, [t, v], maxPoints)
  }
}

/** Append a point and remove the oldest overflow in one operation. */
export function pushPointBounded(
  series: [number, number][],
  point: [number, number],
  maxPoints: number
): number {
  series.push(point)
  const overflow = series.length - maxPoints
  if (overflow > 0) series.splice(0, overflow)
  return Math.max(overflow, 0)
}
