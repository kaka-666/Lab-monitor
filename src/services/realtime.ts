import { useMonitorStore } from '../stores/monitor'

const WS_URL =
  (import.meta.env.VITE_LIVE_WS_URL as string | undefined) || 'ws://127.0.0.1:8765/ws'

const RECONNECT_BASE_MS = 1000
const RECONNECT_MAX_MS = 30000

let ws: WebSocket | null = null
let reconnectTimer: ReturnType<typeof setTimeout> | null = null
let shouldRun = false
let reconnectAttempt = 0
let heartbeatTimer: ReturnType<typeof setInterval> | null = null

function clearReconnect() {
  if (reconnectTimer) {
    clearTimeout(reconnectTimer)
    reconnectTimer = null
  }
}

function clearHeartbeat() {
  if (heartbeatTimer) {
    clearInterval(heartbeatTimer)
    heartbeatTimer = null
  }
}

function scheduleReconnect() {
  clearReconnect()
  if (!shouldRun) return
  const delay = Math.min(RECONNECT_MAX_MS, RECONNECT_BASE_MS * 2 ** reconnectAttempt)
  reconnectAttempt += 1
  reconnectTimer = setTimeout(connect, delay)
}

function parseMessage(raw: string): { channelId: string; ts: number; value: number }[] {
  const data = JSON.parse(raw) as unknown
  const list = Array.isArray(data) ? data : [data]
  const out: { channelId: string; ts: number; value: number }[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const o = item as Record<string, unknown>
    const channelId = o.channelId
    const value = o.value
    if (typeof channelId !== 'string' || typeof value !== 'number' || !Number.isFinite(value)) continue
    const ts = typeof o.ts === 'number' && Number.isFinite(o.ts) ? o.ts : Date.now()
    out.push({ channelId, ts, value })
  }
  return out
}

function connect() {
  const monitor = useMonitorStore()
  if (!shouldRun || monitor.useSimulation) return

  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
    return
  }

  monitor.liveConnected = false
  try {
    ws = new WebSocket(WS_URL)
  } catch {
    scheduleReconnect()
    return
  }

  ws.onopen = () => {
    monitor.liveConnected = true
    monitor.lastIngestError = ''
    reconnectAttempt = 0
    clearHeartbeat()
    heartbeatTimer = setInterval(() => {
      if (ws?.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: 'ping', ts: Date.now() }))
    }, 15000)
  }

  ws.onmessage = (ev) => {
    if (typeof ev.data !== 'string') return
    try {
      const points = parseMessage(ev.data)
      monitor.ingestBatch(points)
    } catch (error) {
      monitor.lastIngestError = error instanceof Error ? error.message : 'Malformed live payload'
    }
  }

  ws.onerror = () => {
    monitor.liveConnected = false
  }

  ws.onclose = () => {
    ws = null
    clearHeartbeat()
    monitor.liveConnected = false
    scheduleReconnect()
  }
}

export function startLiveFeed() {
  shouldRun = true
  clearReconnect()
  reconnectAttempt = 0
  connect()
}

export function stopLiveFeed() {
  shouldRun = false
  clearReconnect()
  clearHeartbeat()
  reconnectAttempt = 0
  if (ws) {
    ws.onclose = null
    ws.close()
    ws = null
  }
  useMonitorStore().liveConnected = false
}

/** 真实数据模式下手动重连 WebSocket */
export function reconnectLiveFeed() {
  stopLiveFeed()
  startLiveFeed()
}

export function getLiveWsUrl(): string {
  return WS_URL
}
