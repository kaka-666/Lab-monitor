import type { AlarmRecord, AuditRecord, SampleRecord, User } from '../types/domain'
import type { ChannelConfig } from '../mock/channels'

const configuredApiBase = import.meta.env.VITE_API_BASE as string | undefined
const API_BASE = (configuredApiBase || '/api').replace(/\/$/, '')
export const isRemoteApiEnabled = Boolean(configuredApiBase)

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message)
    this.name = 'ApiError'
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init.headers ?? {}) },
  })
  const body = (await response.json().catch(() => ({}))) as { data?: T; message?: string }
  if (!response.ok) throw new ApiError(response.status, body.message || `Request failed: ${response.status}`)
  return body.data as T
}

export const api = {
  health: () => request<{ ok: boolean; version: string }>('/health'),
  login: (username: string, password: string) => request<{ token: string; user: User }>('/auth/login', {
    method: 'POST', body: JSON.stringify({ username, password }),
  }),
  channels: (token: string) => request<ChannelConfig[]>('/channels', { headers: { Authorization: `Bearer ${token}` } }),
  updateChannels: (token: string, channels: ChannelConfig[]) => request<ChannelConfig[]>('/channels', {
    method: 'PUT', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ channels }),
  }),
  alarms: (token: string, query = '') => request<{ items: AlarmRecord[]; total: number }>(`/alarms${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  }),
  createAlarm: (token: string, alarm: AlarmRecord) => request<AlarmRecord>('/alarms', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ alarm }),
  }),
  acknowledgeAlarm: (token: string, id: string) => request<AlarmRecord>(`/alarms/${id}/ack`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
  }),
  resolveAlarm: (token: string, id: string) => request<AlarmRecord>(`/alarms/${id}/resolve`, {
    method: 'POST', headers: { Authorization: `Bearer ${token}` },
  }),
  ingestSamples: (token: string, samples: SampleRecord[]) => request<{ accepted: number }>('/samples', {
    method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: JSON.stringify({ samples }),
  }),
  samples: (token: string, query = '') => request<{ items: SampleRecord[]; total: number }>(`/samples${query ? `?${query}` : ''}`, {
    headers: { Authorization: `Bearer ${token}` },
  }),
  audit: (token: string) => request<AuditRecord[]>('/audit', { headers: { Authorization: `Bearer ${token}` } }),
}
