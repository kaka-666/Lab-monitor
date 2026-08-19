/**
 * 本地 WebSocket 采集模拟器：向 lab-monitor「真实数据」模式推送采样点。
 * 用法：npm run live:server
 * 默认：ws://127.0.0.1:8765/ws
 */
import { WebSocketServer } from 'ws'

const PORT = Number(process.env.LIVE_WS_PORT || 8765)
const INTERVAL_MS = Number(process.env.LIVE_WS_INTERVAL_MS || 1000)

const CHANNELS = [
  { id: 'ch1', phase: 0, amplitude: 18, offset: 52 },
  { id: 'ch2', phase: 0.7, amplitude: 16, offset: 54 },
  { id: 'ch3', phase: 1.2, amplitude: 20, offset: 50 },
  { id: 'ch4', phase: 0.3, amplitude: 14, offset: 52 },
  { id: 'ch5', phase: 2.1, amplitude: 22, offset: 48 },
  { id: 'ch6', phase: 0.9, amplitude: 15, offset: 50 },
]

let tick = 0

function sampleValue(ch, index) {
  const x = index / 40
  const noise = (Math.random() - 0.5) * (ch.amplitude * 0.1)
  const drift = Math.sin(x * 0.05) * (ch.amplitude * 0.12)
  return (
    ch.offset +
    ch.amplitude * Math.sin(x + ch.phase * Math.PI * 2) * 0.85 +
    drift +
    noise
  )
}

function buildBatch() {
  const ts = Date.now()
  tick += 1
  return CHANNELS.map((ch) => ({
    channelId: ch.id,
    ts,
    value: Number(sampleValue(ch, tick).toFixed(3)),
  }))
}

const wss = new WebSocketServer({ port: PORT, path: '/ws' })

wss.on('connection', (socket) => {
  console.log('[live-ws] client connected')
  const timer = setInterval(() => {
    if (socket.readyState !== 1) return
    socket.send(JSON.stringify(buildBatch()))
  }, INTERVAL_MS)

  socket.on('close', () => {
    clearInterval(timer)
    console.log('[live-ws] client disconnected')
  })
})

console.log(`[live-ws] listening ws://127.0.0.1:${PORT}/ws  interval=${INTERVAL_MS}ms`)
