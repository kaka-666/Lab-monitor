import { createServer } from 'node:http'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { randomUUID } from 'node:crypto'

const PORT = Number(process.env.API_PORT || 8787)
const DATA_FILE = resolve(process.cwd(), 'data/lab-monitor.json')
const accounts = {
  admin: { password: 'admin123', user: { id: 'u-admin', name: '系统管理员', role: 'admin', organization: '实验室管理中心' } },
  operator: { password: 'operator123', user: { id: 'u-operator', name: '实验操作员', role: 'operator', organization: '结构实验室' } },
  viewer: { password: 'viewer123', user: { id: 'u-viewer', name: '只读访客', role: 'viewer', organization: '结构实验室' } },
}
const permissions = {
  admin: ['alarm:ack', 'alarm:resolve', 'channel:write', 'audit:read'],
  operator: ['alarm:ack', 'alarm:resolve', 'channel:write'],
  viewer: [],
}
const defaults = [
  { id: 'ch1', name: '应变 ε₁', deviceId: 'DAQ-01', unit: 'με', color: '#5ad8a6', upper: 78, lower: 28 },
  { id: 'ch2', name: '应变 ε₂', deviceId: 'DAQ-01', unit: 'με', color: '#5b8ff9', upper: 80, lower: 30 },
  { id: 'ch3', name: '加速度 a_z', deviceId: 'DAQ-02', unit: 'g', color: '#f6bd16', upper: 82, lower: 22 },
  { id: 'ch4', name: '温度 T', deviceId: 'DAQ-02', unit: '°C', color: '#e86452', upper: 85, lower: 25 },
  { id: 'ch5', name: '声发射 AE', deviceId: 'DAQ-03', unit: 'dB', color: '#945fb9', upper: 88, lower: 18 },
  { id: 'ch6', name: '位移 δ', deviceId: 'DAQ-03', unit: 'mm', color: '#13c2c2', upper: 75, lower: 28 },
]

mkdirSync(dirname(DATA_FILE), { recursive: true })
let state = { channels: defaults, alarms: [], audit: [], samples: [] }
if (existsSync(DATA_FILE)) {
  try { state = { ...state, ...JSON.parse(readFileSync(DATA_FILE, 'utf8')) } } catch { /* use defaults */ }
}
const sessions = new Map()

function save() { writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf8') }
function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type, Authorization', 'Access-Control-Allow-Methods': 'GET,POST,PUT,OPTIONS' })
  res.end(JSON.stringify(data))
}
function body(req) {
  return new Promise((resolveBody, reject) => {
    let raw = ''
    req.on('data', (chunk) => { raw += chunk })
    req.on('end', () => { try { resolveBody(raw ? JSON.parse(raw) : {}) } catch (error) { reject(error) } })
    req.on('error', reject)
  })
}
function auth(req) {
  const token = req.headers.authorization?.replace(/^Bearer\s+/i, '')
  return token ? sessions.get(token) : null
}
function can(user, permission) { return Boolean(user && permissions[user.role]?.includes(permission)) }
function audit(user, action, resource, detail = '') {
  if (!user) return
  state.audit.unshift({ id: randomUUID(), ts: Date.now(), userId: user.id, userName: user.name, action, resource, detail })
  state.audit = state.audit.slice(0, 1000)
  save()
}

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {})
  const url = new URL(req.url, `http://${req.headers.host}`)
  try {
    if (req.method === 'GET' && url.pathname === '/api/health') return send(res, 200, { data: { ok: true, version: '1.0.0' } })
    if (req.method === 'POST' && url.pathname === '/api/auth/login') {
      const input = await body(req)
      const account = accounts[String(input.username || '').toLowerCase()]
      if (!account || account.password !== input.password) return send(res, 401, { message: 'Invalid credentials' })
      const token = randomUUID()
      sessions.set(token, account.user)
      return send(res, 200, { data: { token, user: account.user } })
    }
    const user = auth(req)
    if (!user) return send(res, 401, { message: 'Authentication required' })
    if (req.method === 'GET' && url.pathname === '/api/channels') return send(res, 200, { data: state.channels })
    if (req.method === 'PUT' && url.pathname === '/api/channels') {
      if (!can(user, 'channel:write')) return send(res, 403, { message: 'Permission denied' })
      const input = await body(req)
      if (!Array.isArray(input.channels)) return send(res, 400, { message: 'channels must be an array' })
      state.channels = input.channels
      audit(user, 'channel.update', 'channels', `${state.channels.length} channels`)
      return send(res, 200, { data: state.channels })
    }
    if (req.method === 'GET' && url.pathname === '/api/alarms') {
      const page = Math.max(1, Number(url.searchParams.get('page') || 1))
      const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get('pageSize') || 20)))
      const filtered = state.alarms.filter((item) => (!url.searchParams.get('channelId') || item.channelId === url.searchParams.get('channelId')) && (!url.searchParams.get('status') || item.status === url.searchParams.get('status')))
      return send(res, 200, { data: { items: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length } })
    }
    if (req.method === 'POST' && url.pathname === '/api/samples') {
      const input = await body(req)
      if (!Array.isArray(input.samples)) return send(res, 400, { message: 'samples must be an array' })
      const accepted = input.samples
        .filter((sample) => typeof sample.channelId === 'string' && Number.isFinite(sample.ts) && Number.isFinite(sample.value))
        .map((sample) => ({ channelId: sample.channelId, ts: sample.ts, value: sample.value, source: sample.source === 'simulation' ? 'simulation' : 'live' }))
      state.samples.push(...accepted)
      if (state.samples.length > 100000) state.samples.splice(0, state.samples.length - 100000)
      save()
      return send(res, 201, { data: { accepted: accepted.length } })
    }
    if (req.method === 'GET' && url.pathname === '/api/samples') {
      const page = Math.max(1, Number(url.searchParams.get('page') || 1))
      const pageSize = Math.min(1000, Math.max(1, Number(url.searchParams.get('pageSize') || 200)))
      const from = Number(url.searchParams.get('from') || 0)
      const to = Number(url.searchParams.get('to') || Number.MAX_SAFE_INTEGER)
      const channelId = url.searchParams.get('channelId')
      const filtered = state.samples
        .filter((sample) => (!channelId || sample.channelId === channelId) && sample.ts >= from && sample.ts <= to)
        .sort((a, b) => b.ts - a.ts)
      return send(res, 200, { data: { items: filtered.slice((page - 1) * pageSize, page * pageSize), total: filtered.length } })
    }
    if (req.method === 'POST' && url.pathname === '/api/alarms') {
      const input = await body(req)
      if (!input.alarm?.id || !input.alarm?.channelId) return send(res, 400, { message: 'alarm id and channelId are required' })
      const existing = state.alarms.find((item) => item.id === input.alarm.id)
      if (!existing) {
        state.alarms.unshift({ ...input.alarm, status: input.alarm.status || 'open' })
        state.alarms = state.alarms.slice(0, 5000)
        save()
      }
      return send(res, 201, { data: existing || input.alarm })
    }
    const alarmMatch = url.pathname.match(/^\/api\/alarms\/([^/]+)\/(ack|resolve)$/)
    if (req.method === 'POST' && alarmMatch) {
      const permission = alarmMatch[2] === 'ack' ? 'alarm:ack' : 'alarm:resolve'
      if (!can(user, permission)) return send(res, 403, { message: 'Permission denied' })
      const alarm = state.alarms.find((item) => item.id === alarmMatch[1])
      if (!alarm) return send(res, 404, { message: 'Alarm not found' })
      const now = Date.now()
      if (alarmMatch[2] === 'ack') { alarm.status = 'acknowledged'; alarm.acknowledgedBy = user.name; alarm.acknowledgedAt = now }
      else { alarm.status = 'resolved'; alarm.resolvedBy = user.name; alarm.resolvedAt = now }
      audit(user, `alarm.${alarmMatch[2]}`, `alarm:${alarm.id}`, alarm.channelName)
      return send(res, 200, { data: alarm })
    }
    if (req.method === 'GET' && url.pathname === '/api/audit') {
      if (!can(user, 'audit:read')) return send(res, 403, { message: 'Permission denied' })
      return send(res, 200, { data: state.audit })
    }
    return send(res, 404, { message: 'Not found' })
  } catch (error) {
    return send(res, 500, { message: error instanceof Error ? error.message : 'Internal server error' })
  }
})

server.listen(PORT, () => console.log(`[api] listening http://127.0.0.1:${PORT}/api`))
