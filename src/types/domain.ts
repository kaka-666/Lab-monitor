export type UserRole = 'admin' | 'operator' | 'viewer'

export type Permission =
  | 'monitor:read'
  | 'alarm:ack'
  | 'alarm:resolve'
  | 'channel:write'
  | 'settings:write'
  | 'audit:read'

export interface User {
  id: string
  name: string
  role: UserRole
  organization: string
}

export type AlarmKind = 'upper' | 'lower'
export type AlarmStatus = 'open' | 'acknowledged' | 'resolved'

export interface AlarmRecord {
  id: string
  ts: number
  channelId: string
  channelName: string
  kind: AlarmKind
  value: number
  limit: number
  status: AlarmStatus
  acknowledgedBy?: string
  acknowledgedAt?: number
  resolvedBy?: string
  resolvedAt?: number
  source: 'simulation' | 'live'
}

export interface AuditRecord {
  id: string
  ts: number
  userId: string
  userName: string
  action: string
  resource: string
  detail?: string
}

export interface SampleRecord {
  channelId: string
  ts: number
  value: number
  source: 'simulation' | 'live'
}

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  admin: [
    'monitor:read',
    'alarm:ack',
    'alarm:resolve',
    'channel:write',
    'settings:write',
    'audit:read',
  ],
  operator: ['monitor:read', 'alarm:ack', 'alarm:resolve', 'channel:write', 'settings:write'],
  viewer: ['monitor:read'],
}
