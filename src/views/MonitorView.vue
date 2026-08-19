<script setup lang="ts">
defineOptions({ name: 'MonitorView' })

import { Monitor } from '@element-plus/icons-vue'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import MonitorChart from '../components/MonitorChart.vue'
import { useAppearanceStore } from '../stores/appearance'
import type { ChannelConfig } from '../mock/channels'
import { useChannelStore } from '../stores/channel'
import { reconnectLiveFeed } from '../services/realtime'
import { useMonitorStore } from '../stores/monitor'

const { t } = useI18n()
const channelStore = useChannelStore()
const monitor = useMonitorStore()
const appearance = useAppearanceStore()
const { channels } = storeToRefs(channelStore)
const { series, activeIds, simRunning, lastUpdate, useSimulation, liveConnected, receivedPoints, droppedPoints } =
  storeToRefs(monitor)
const { sampleIntervalMs } = storeToRefs(appearance)

function onChannelToggle(id: string, value: unknown) {
  monitor.toggleChannel(id, value === true)
}

const pageRef = ref<HTMLElement | null>(null)
const isFullscreen = ref(false)

function onFsChange() {
  isFullscreen.value = !!document.fullscreenElement
}

onMounted(() => {
  document.addEventListener('fullscreenchange', onFsChange)
})
onBeforeUnmount(() => {
  document.removeEventListener('fullscreenchange', onFsChange)
})

const alerts = computed(() => {
  const list: { time: string; channel: string; msg: string; level: 'warn' | 'danger' }[] = []
  for (const ch of channels.value) {
    const pts = series.value[ch.id]
    if (!pts?.length) continue
    const v = pts[pts.length - 1][1]
    const ts = new Date(pts[pts.length - 1][0]).toLocaleTimeString()
    if (v > ch.upper) {
      list.push({
        time: ts,
        channel: ch.name,
        msg: t('alarm.above', { v: ch.upper }),
        level: 'danger',
      })
    } else if (v < ch.lower) {
      list.push({
        time: ts,
        channel: ch.name,
        msg: t('alarm.below', { v: ch.lower }),
        level: 'warn',
      })
    }
  }
  return list.slice(-8).reverse()
})

function statsFor(ch: ChannelConfig) {
  const pts = series.value[ch.id] ?? []
  if (!pts.length) return { cur: 0, max: 0, min: 0 }
  const vals = pts.map((p) => p[1])
  return {
    cur: vals[vals.length - 1],
    max: Math.max(...vals),
    min: Math.min(...vals),
  }
}

function toggleFs() {
  const el = pageRef.value
  if (!el) return
  if (!document.fullscreenElement) void el.requestFullscreen().catch(() => {})
  else void document.exitFullscreen()
}

const chartFontPx = computed(() => {
  const m: Record<string, number> = { s: 12, m: 13, l: 14 }
  return m[appearance.fontSizeStep] ?? 13
})
</script>

<template>
  <div ref="pageRef" class="page">
    <el-container class="inner">
      <el-header class="header" height="auto">
        <div class="header-row">
          <div>
            <h1 class="title">{{ t('app.title') }}</h1>
            <p class="subtitle">{{ t('app.subtitle') }}</p>
          </div>
          <div class="header-meta">
            <span class="muted data-source-label">{{ t('monitor.dataSource') }}</span>
            <el-switch
              :model-value="useSimulation"
              inline-prompt
              :active-text="t('monitor.simDataOn')"
              :inactive-text="t('monitor.simDataOff')"
              @update:model-value="monitor.setUseSimulation($event === true)"
            />
            <template v-if="useSimulation">
              <el-tag type="info" effect="dark" round>
                {{ t('monitor.refresh', { n: sampleIntervalMs / 1000 }) }}
              </el-tag>
              <el-switch
                v-model="simRunning"
                inline-prompt
                :active-text="t('monitor.simOn')"
                :inactive-text="t('monitor.simOff')"
              />
            </template>
            <template v-else>
              <el-tag :type="liveConnected ? 'success' : 'warning'" effect="dark" round>
                {{
                  liveConnected ? t('monitor.liveConnected') : t('monitor.liveDisconnected')
                }}
              </el-tag>
              <el-button v-if="!liveConnected" size="small" type="primary" @click="reconnectLiveFeed">
                {{ t('monitor.reconnect') }}
              </el-button>
            </template>
            <span class="muted">{{ t('monitor.lastUpdate') }} {{ new Date(lastUpdate).toLocaleTimeString() }}</span>
            <el-tag size="small" effect="plain">{{ t('monitor.received', { n: receivedPoints }) }}</el-tag>
            <el-tag v-if="droppedPoints" size="small" type="warning" effect="plain">{{ t('monitor.dropped', { n: droppedPoints }) }}</el-tag>
            <el-button size="small" @click="toggleFs">
              <el-icon class="mr"><Monitor /></el-icon>
              {{ isFullscreen ? t('monitor.exitFullscreen') : t('monitor.fullscreen') }}
            </el-button>
          </div>
        </div>
      </el-header>

      <el-main class="main">
        <el-row :gutter="16">
          <el-col v-for="ch in channels" :key="ch.id" :xs="24" :sm="12" :md="8" :lg="4">
            <el-card shadow="hover" class="kpi-card" :body-style="{ padding: '12px 14px' }">
              <div class="kpi-name">{{ ch.name }}</div>
              <div class="kpi-cur">{{ statsFor(ch).cur.toFixed(2) }} <span class="kpi-unit">{{ ch.unit }}</span></div>
              <div class="kpi-sub">
                {{
                  t('monitor.kpiHighLow', {
                    max: statsFor(ch).max.toFixed(1),
                    min: statsFor(ch).min.toFixed(1),
                  })
                }}
              </div>
            </el-card>
          </el-col>
        </el-row>

        <el-row :gutter="16" class="row-main">
          <el-col :xs="24" :lg="5">
            <el-card shadow="never" class="panel">
              <template #header>
                <span>{{ t('monitor.channels') }}</span>
              </template>
              <div class="channel-list">
                <el-checkbox
                  v-for="ch in channels"
                  :key="ch.id"
                  :model-value="activeIds.includes(ch.id)"
                  :style="{ '--el-checkbox-checked-text-color': ch.color }"
                  @update:model-value="onChannelToggle(ch.id, $event)"
                >
                  <span :style="{ color: ch.color }">{{ ch.name }}</span>
                </el-checkbox>
              </div>
              <el-divider />
              <p class="hint">{{ t('monitor.hint') }}</p>
            </el-card>

            <el-card shadow="never" class="panel alert-card">
              <template #header>
                <span>{{ t('monitor.recentAlarms') }}</span>
                <el-badge v-if="alerts.length" :value="alerts.length" class="badge" />
              </template>
              <el-empty
                v-if="!alerts.length"
                :description="t('alarm.noneRecent')"
                :image-size="64"
              />
              <el-timeline v-else>
                <el-timeline-item
                  v-for="(a, i) in alerts"
                  :key="i"
                  :type="a.level === 'danger' ? 'danger' : 'warning'"
                  :timestamp="a.time"
                  placement="top"
                >
                  {{ a.channel }} — {{ a.msg }}
                </el-timeline-item>
              </el-timeline>
            </el-card>
          </el-col>

          <el-col :xs="24" :lg="19">
            <el-card shadow="never" class="panel chart-panel">
              <template #header>
                <span>{{ t('monitor.chart') }}</span>
              </template>
              <el-alert
                v-if="!useSimulation && !liveConnected"
                type="warning"
                :title="t('monitor.liveRequiredTitle')"
                :description="t('monitor.liveRequiredDesc')"
                show-icon
                :closable="false"
                class="live-alert"
              />
              <MonitorChart
                :channels="channels"
                :active-ids="activeIds"
                :series="series"
                :chart-font-px="chartFontPx"
              />
            </el-card>
          </el-col>
        </el-row>
      </el-main>
    </el-container>
  </div>
</template>

<style scoped>
.page {
  min-height: calc(100vh - 120px);
  background: transparent;
}

.inner {
  max-width: 1440px;
  margin: 0 auto;
}

.header {
  padding: 8px 0 8px;
}

.header-row {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 16px;
}

.title {
  margin: 0;
  font-size: 1.35rem;
  font-weight: 600;
  letter-spacing: 0.02em;
}

.subtitle {
  margin: 6px 0 0;
  font-size: 0.85rem;
  color: var(--el-text-color-secondary);
}

.header-meta {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.muted {
  font-size: 0.8rem;
  color: var(--el-text-color-secondary);
}

.data-source-label {
  margin-right: -4px;
}

.live-alert {
  margin-bottom: 12px;
}

.mr {
  margin-right: 4px;
  vertical-align: middle;
}

.main {
  padding: 8px 0 0;
}

.kpi-card {
  margin-bottom: 16px;
  background: rgba(15, 23, 42, 0.65);
  border: 1px solid rgba(51, 65, 85, 0.6);
}

.kpi-name {
  font-size: 0.8rem;
  color: var(--el-text-color-secondary);
}

.kpi-cur {
  font-size: 1.35rem;
  font-weight: 600;
  margin-top: 4px;
  font-variant-numeric: tabular-nums;
}

.kpi-sub {
  font-size: 0.75rem;
  color: var(--el-text-color-secondary);
  margin-top: 4px;
}

.row-main {
  margin-top: 4px;
}

.panel {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(51, 65, 85, 0.55);
  margin-bottom: 16px;
}

.chart-panel {
  min-height: 460px;
}

.chart-panel :deep(.el-card__body) {
  height: 420px;
}

.channel-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.hint {
  margin: 0;
  font-size: 0.75rem;
  color: var(--el-text-color-secondary);
  line-height: 1.4;
}

.alert-card :deep(.el-card__header) {
  display: flex;
  align-items: center;
  gap: 8px;
}

.badge {
  margin-left: auto;
}

.kpi-unit {
  font-size: 0.72rem;
  font-weight: 400;
  color: var(--el-text-color-secondary);
}

@media (max-width: 860px) {
  .header-row {
    align-items: flex-start;
  }

  .header-meta {
    gap: 8px;
  }

  .chart-panel {
    min-height: 360px;
  }

  .chart-panel :deep(.el-card__body) {
    height: 320px;
    padding: 10px;
  }
}
</style>
