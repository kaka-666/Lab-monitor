import { defineStore } from 'pinia'
import type { Locale } from '../i18n'

export type FontFamilyKey = 'system' | 'sans' | 'mono'
export type FontSizeStep = 's' | 'm' | 'l'

const FONT_STACK: Record<FontFamilyKey, string> = {
  system:
    'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Noto Sans", sans-serif',
  sans: '"Segoe UI", system-ui, -apple-system, Roboto, "Helvetica Neue", Arial, sans-serif',
  mono: 'ui-monospace, "Cascadia Code", "SF Mono", Consolas, "Liberation Mono", Menlo, monospace',
}

const FONT_SIZE_PX: Record<FontSizeStep, string> = {
  s: '13px',
  m: '15px',
  l: '17px',
}

export function applyAppearanceCss(root: HTMLElement, p: {
  fontFamily: FontFamilyKey
  fontSizeStep: FontSizeStep
}) {
  root.style.setProperty('--app-font-family', FONT_STACK[p.fontFamily])
  root.style.setProperty('--app-font-size', FONT_SIZE_PX[p.fontSizeStep])
}

export const useAppearanceStore = defineStore('appearance', {
  state: () => ({
    locale: 'zh' as Locale,
    fontFamily: 'sans' as FontFamilyKey,
    fontSizeStep: 'm' as FontSizeStep,
    sampleIntervalMs: 1000,
    maxPoints: 420,
    /** 同通道同类告警最小间隔（ms），用于抑制告警洪泛 */
    alarmThrottleMs: 5000,
  }),
  actions: {
    setLocale(l: Locale) {
      this.locale = l
    },
    setFontFamily(f: FontFamilyKey) {
      this.fontFamily = f
    },
    setFontSizeStep(s: FontSizeStep) {
      this.fontSizeStep = s
    },
    setSampleIntervalMs(ms: number) {
      this.sampleIntervalMs = Math.min(3000, Math.max(200, Math.round(ms)))
    },
    setMaxPoints(n: number) {
      this.maxPoints = Math.min(2000, Math.max(100, Math.round(n)))
    },
    setAlarmThrottleMs(ms: number) {
      this.alarmThrottleMs = Math.min(60_000, Math.max(1000, Math.round(ms)))
    },
  },
  persist: {
    paths: [
      'locale',
      'fontFamily',
      'fontSizeStep',
      'sampleIntervalMs',
      'maxPoints',
      'alarmThrottleMs',
    ],
  },
})
