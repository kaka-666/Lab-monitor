<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { storeToRefs } from 'pinia'
import { useAlarmStore } from '../stores/alarm'
import { useChannelStore } from '../stores/channel'
import { useAuthStore } from '../stores/auth'
import type { AlarmStatus } from '../types/domain'
import { ElMessage } from 'element-plus/es/components/message/index'

const { t } = useI18n()
const alarmStore = useAlarmStore()
const channelStore = useChannelStore()
const auth = useAuthStore()
const { records } = storeToRefs(alarmStore)

const filterChannelId = ref<string>('all')
const statusFilter = ref<AlarmStatus | 'all'>('all')
const dateRange = ref<[Date, Date] | null>(null)
const currentPage = ref(1)
const pageSize = 20

const channelOptions = computed(() => [
  { id: 'all', name: t('alarm.all') },
  ...channelStore.channels.map((c) => ({ id: c.id, name: c.name })),
])

const filtered = computed(() => {
  return records.value.filter((record) => {
    const matchesChannel = filterChannelId.value === 'all' || record.channelId === filterChannelId.value
    const matchesStatus = statusFilter.value === 'all' || record.status === statusFilter.value
    const matchesDate = !dateRange.value || (record.ts >= dateRange.value[0].getTime() && record.ts <= dateRange.value[1].getTime())
    return matchesChannel && matchesStatus && matchesDate
  })
})

const paged = computed(() => filtered.value.slice((currentPage.value - 1) * pageSize, currentPage.value * pageSize))
const canAck = computed(() => auth.can('alarm:ack'))
const canResolve = computed(() => auth.can('alarm:resolve'))

watch([filterChannelId, statusFilter, dateRange], () => {
  currentPage.value = 1
}, { deep: true })

function timeStr(ts: number) {
  return new Date(ts).toLocaleString()
}

function typeLabel(kind: 'upper' | 'lower') {
  return kind === 'upper' ? t('alarm.levelHigh') : t('alarm.levelLow')
}

function statusLabel(status: AlarmStatus) {
  return t(`alarm.status.${status}`)
}

function statusType(status: AlarmStatus) {
  if (status === 'resolved') return 'success'
  if (status === 'acknowledged') return 'warning'
  return 'danger'
}

async function acknowledge(id: string) {
  if (await alarmStore.acknowledgeWithSync(id)) ElMessage.success(t('alarm.acknowledged'))
  else ElMessage.error(t('auth.noPermission'))
}

async function resolve(id: string) {
  if (await alarmStore.resolveWithSync(id)) ElMessage.success(t('alarm.resolved'))
  else ElMessage.error(t('auth.noPermission'))
}

function clearResolved() {
  alarmStore.clearResolved()
  ElMessage.success(t('alarm.clearedResolved'))
}

function exportCsv() {
  const header = [t('alarm.time'), t('alarm.channel'), t('alarm.type'), t('alarm.statusLabel'), t('alarm.valueCol'), t('alarm.limitCol')]
  const rows = filtered.value.map((record) => [
    timeStr(record.ts), record.channelName, typeLabel(record.kind), statusLabel(record.status), record.value.toFixed(2), record.limit.toFixed(2),
  ])
  const csv = [header, ...rows].map((row) => row.map((value) => `"${value.replaceAll('"', '""')}"`).join(',')).join('\n')
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `lab-monitor-alarms-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div class="view">
    <el-card shadow="never" class="card">
      <template #header>
        <span>{{ t('nav.alarms') }}</span>
        <div class="filter">
          <el-select v-model="filterChannelId" :placeholder="t('alarm.filterChannel')" style="width: 150px" size="small">
            <el-option
              v-for="opt in channelOptions"
              :key="String(opt.id)"
              :label="opt.name"
              :value="opt.id"
            />
          </el-select>
          <el-select v-model="statusFilter" :placeholder="t('alarm.filterStatus')" style="width: 140px" size="small">
            <el-option :label="t('alarm.all')" value="all" />
            <el-option v-for="status in (['open', 'acknowledged', 'resolved'] as AlarmStatus[])" :key="status" :label="statusLabel(status)" :value="status" />
          </el-select>
          <el-date-picker v-model="dateRange" type="daterange" :start-placeholder="t('alarm.startDate')" :end-placeholder="t('alarm.endDate')" style="width: 240px" size="small" />
          <el-button size="small" @click="exportCsv">{{ t('alarm.export') }}</el-button>
          <el-button v-if="canResolve" size="small" @click="clearResolved">{{ t('alarm.clearResolved') }}</el-button>
        </div>
      </template>

      <el-empty v-if="!filtered.length" :description="t('alarm.emptyPage')" />

      <el-table v-else :data="paged" stripe border style="width: 100%">
        <el-table-column :label="t('alarm.time')" min-width="180">
          <template #default="{ row }">{{ timeStr(row.ts) }}</template>
        </el-table-column>
        <el-table-column :label="t('alarm.channel')" prop="channelName" min-width="120" />
        <el-table-column :label="t('alarm.type')" width="120">
          <template #default="{ row }">{{ typeLabel(row.kind) }}</template>
        </el-table-column>
        <el-table-column :label="t('alarm.level')" width="100">
          <template #default="{ row }">
            <el-tag :type="row.kind === 'upper' ? 'danger' : 'warning'" size="small">{{
              typeLabel(row.kind)
            }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="t('alarm.statusLabel')" width="110">
          <template #default="{ row }">
            <el-tag :type="statusType(row.status)" size="small">{{ statusLabel(row.status) }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="t('alarm.valueCol')" width="100">
          <template #default="{ row }">{{ row.value.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column :label="t('alarm.limitCol')" width="100">
          <template #default="{ row }">{{ row.limit.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column :label="t('alarm.actions')" width="190" fixed="right">
          <template #default="{ row }">
            <el-button v-if="canAck && row.status === 'open'" text type="primary" size="small" @click="acknowledge(row.id)">{{ t('alarm.ack') }}</el-button>
            <el-button v-if="canResolve && row.status !== 'resolved'" text type="success" size="small" @click="resolve(row.id)">{{ t('alarm.resolve') }}</el-button>
          </template>
        </el-table-column>
      </el-table>
      <el-pagination v-if="filtered.length" v-model:current-page="currentPage" :page-size="pageSize" :total="filtered.length" layout="total, prev, pager, next" class="pagination" />
    </el-card>
  </div>
</template>

<style scoped>
.view {
  max-width: 960px;
}

.card {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(51, 65, 85, 0.55);
}

.card :deep(.el-card__header) {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.filter {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  flex-wrap: wrap;
  gap: 8px;
}

.pagination {
  justify-content: flex-end;
  margin-top: 16px;
}

.muted {
  font-size: 0.85rem;
  color: var(--el-text-color-secondary);
}
</style>
