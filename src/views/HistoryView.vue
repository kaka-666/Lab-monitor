<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus/es/components/message/index'
import { api, ApiError, isRemoteApiEnabled } from '../services/api'
import { useAuthStore } from '../stores/auth'
import { useChannelStore } from '../stores/channel'
import type { SampleRecord } from '../types/domain'

const { t } = useI18n()
const auth = useAuthStore()
const channelStore = useChannelStore()

const channelId = ref('all')
const dateRange = ref<[Date, Date] | null>(null)
const rows = ref<SampleRecord[]>([])
const total = ref(0)
const currentPage = ref(1)
const pageSize = 50
const loading = ref(false)
const requestSequence = ref(0)

const channelOptions = computed(() => [
  { id: 'all', name: t('history.allChannels') },
  ...channelStore.channels.map((channel) => ({ id: channel.id, name: channel.name })),
])

function channelName(id: string) {
  return channelStore.channels.find((channel) => channel.id === id)?.name || id
}

function timeStr(ts: number) {
  return new Date(ts).toLocaleString()
}

function sourceLabel(source: SampleRecord['source']) {
  return source === 'simulation' ? t('history.simulation') : t('history.live')
}

function buildQuery(page = currentPage.value) {
  const params = new URLSearchParams({ page: String(page), pageSize: String(pageSize) })
  if (channelId.value !== 'all') params.set('channelId', channelId.value)
  if (dateRange.value) {
    const [start, end] = dateRange.value
    const endOfDay = new Date(end)
    endOfDay.setHours(23, 59, 59, 999)
    params.set('from', String(start.getTime()))
    params.set('to', String(endOfDay.getTime()))
  }
  return params.toString()
}

async function loadSamples() {
  if (!isRemoteApiEnabled) return
  const sequence = ++requestSequence.value
  loading.value = true
  try {
    const result = await api.samples(auth.sessionToken, buildQuery())
    if (sequence !== requestSequence.value) return
    rows.value = result.items
    total.value = result.total
  } catch (error) {
    if (sequence !== requestSequence.value) return
    rows.value = []
    total.value = 0
    const message = error instanceof ApiError ? error.message : t('history.loadFailed')
    ElMessage.error(message)
  } finally {
    if (sequence === requestSequence.value) loading.value = false
  }
}

function resetFilters() {
  channelId.value = 'all'
  dateRange.value = null
  currentPage.value = 1
  void loadSamples()
}

function changePage(page: number) {
  currentPage.value = page
  void loadSamples()
}

watch([channelId, dateRange], () => {
  currentPage.value = 1
  void loadSamples()
}, { deep: true })

onMounted(() => {
  void loadSamples()
})
</script>

<template>
  <div class="view">
    <el-card shadow="never" class="card">
      <template #header>
        <div class="card-header">
          <div>
            <div class="title">{{ t('history.title') }}</div>
            <div class="muted">{{ t('history.retention') }}</div>
          </div>
          <div class="filter">
            <el-select v-model="channelId" :placeholder="t('history.channel')" size="small" style="width: 170px">
              <el-option v-for="option in channelOptions" :key="option.id" :label="option.name" :value="option.id" />
            </el-select>
            <el-date-picker
              v-model="dateRange"
              type="daterange"
              :start-placeholder="t('alarm.startDate')"
              :end-placeholder="t('alarm.endDate')"
              size="small"
              style="width: 250px"
            />
            <el-button size="small" @click="resetFilters">{{ t('history.reset') }}</el-button>
            <el-button size="small" type="primary" :loading="loading" @click="loadSamples">{{ t('history.refresh') }}</el-button>
          </div>
        </div>
      </template>

      <el-alert
        v-if="!isRemoteApiEnabled"
        :title="t('history.apiRequiredTitle')"
        :description="t('history.apiRequiredDesc')"
        type="info"
        :closable="false"
        show-icon
      />

      <template v-else>
        <div class="summary">{{ t('history.total', { n: total }) }}</div>
        <el-empty v-if="!loading && !rows.length" :description="t('history.empty')" />
        <el-table v-else v-loading="loading" :data="rows" stripe border class="history-table" style="width: 100%">
          <el-table-column :label="t('history.time')" min-width="190">
            <template #default="{ row }">{{ timeStr(row.ts) }}</template>
          </el-table-column>
          <el-table-column :label="t('history.channel')" min-width="150">
            <template #default="{ row }">{{ channelName(row.channelId) }}</template>
          </el-table-column>
          <el-table-column :label="t('history.value')" width="130">
            <template #default="{ row }">{{ row.value.toFixed(3) }}</template>
          </el-table-column>
          <el-table-column :label="t('history.source')" width="130">
            <template #default="{ row }">{{ sourceLabel(row.source) }}</template>
          </el-table-column>
        </el-table>
        <div v-if="!loading && rows.length" class="history-list">
          <div v-for="row in rows" :key="`${row.channelId}-${row.ts}`" class="history-item">
            <div>
              <div class="sample-channel">{{ channelName(row.channelId) }}</div>
              <div class="sample-time">{{ timeStr(row.ts) }}</div>
            </div>
            <div class="sample-value">
              <strong>{{ row.value.toFixed(3) }}</strong>
              <span>{{ sourceLabel(row.source) }}</span>
            </div>
          </div>
        </div>
        <el-pagination
          v-if="total"
          :current-page="currentPage"
          :page-size="pageSize"
          :total="total"
          layout="total, prev, pager, next"
          class="pagination"
          @current-change="changePage"
        />
      </template>
    </el-card>
  </div>
</template>

<style scoped>
.view {
  max-width: 1100px;
}

.card {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(51, 65, 85, 0.55);
}

.card :deep(.el-card__header) {
  padding: 14px 16px;
}

.card-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}

.title {
  font-weight: 600;
}

.muted,
.summary {
  color: var(--el-text-color-secondary);
  font-size: 0.84rem;
}

.muted {
  margin-top: 4px;
}

.summary {
  margin-bottom: 10px;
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

@media (max-width: 700px) {
  .filter {
    width: 100%;
    justify-content: flex-start;
  }

  .filter .el-select,
  .filter .el-date-editor {
    width: 100% !important;
  }

  .history-table {
    display: none;
  }

  .history-list {
    display: grid;
    gap: 0;
    border: 1px solid var(--el-border-color-lighter);
  }

  .history-item {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 12px;
    border-bottom: 1px solid var(--el-border-color-lighter);
  }

  .history-item:last-child {
    border-bottom: 0;
  }

  .sample-channel {
    font-size: 0.9rem;
    font-weight: 600;
  }

  .sample-time,
  .sample-value span {
    color: var(--el-text-color-secondary);
    font-size: 0.78rem;
  }

  .sample-time {
    margin-top: 4px;
  }

  .sample-value {
    display: grid;
    justify-items: end;
    gap: 4px;
    white-space: nowrap;
  }
}

@media (min-width: 701px) {
  .history-list {
    display: none;
  }
}
</style>
