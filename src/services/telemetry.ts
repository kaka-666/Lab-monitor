import type { App } from 'vue'

interface ClientErrorRecord {
  ts: number
  message: string
  context: string
}

const STORAGE_KEY = 'lab-monitor:client-errors'
const MAX_RECORDS = 50

function normalize(error: unknown): string {
  return error instanceof Error ? error.stack || error.message : String(error)
}

export function captureClientError(error: unknown, context: string): void {
  const record: ClientErrorRecord = { ts: Date.now(), message: normalize(error), context }
  const previous = getRecentClientErrors()
  previous.unshift(record)
  sessionStorage.setItem(STORAGE_KEY, JSON.stringify(previous.slice(0, MAX_RECORDS)))
  console.error(`[lab-monitor] ${context}`, error)
}

export function getRecentClientErrors(): ClientErrorRecord[] {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]') as ClientErrorRecord[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export function installTelemetry(app: App): void {
  app.config.errorHandler = (error, _instance, info) => captureClientError(error, `vue:${info}`)
  window.addEventListener('error', (event) => captureClientError(event.error || event.message, 'window:error'))
  window.addEventListener('unhandledrejection', (event) => captureClientError(event.reason, 'window:unhandledrejection'))
}
