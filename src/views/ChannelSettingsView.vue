<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { reactive, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { ElMessage } from 'element-plus/es/components/message/index'
import type { ChannelConfig } from '../mock/channels'
import { useChannelStore } from '../stores/channel'
import { useMonitorStore } from '../stores/monitor'
import { useAuthStore } from '../stores/auth'
import { useAuditStore } from '../stores/audit'

const { t } = useI18n()
const channelStore = useChannelStore()
const monitor = useMonitorStore()
const auth = useAuthStore()
const audit = useAuditStore()
const { channels } = storeToRefs(channelStore)

const rows = reactive<ChannelConfig[]>([])

watch(
  channels,
  (c) => {
    rows.splice(0, rows.length, ...JSON.parse(JSON.stringify(c)) as ChannelConfig[])
  },
  { immediate: true, deep: true }
)

function validateRow(row: ChannelConfig): string | null {
  if (!row.name?.trim()) return t('channelsPage.ruleName')
  if (row.upper <= row.lower) return t('channelsPage.ruleUpperLower')
  return null
}

async function save() {
  if (!auth.can('channel:write')) {
    ElMessage.error(t('auth.noPermission'))
    return
  }
  for (const r of rows) {
    const err = validateRow(r)
    if (err) {
      ElMessage.error(err)
      return
    }
  }
  try {
    await channelStore.save(rows)
  } catch {
    ElMessage.error(t('channelsPage.saveFailed'))
    return
  }
  monitor.ensureSeriesShape(channelStore.channels)
  audit.record('channel.update', 'channels', `${rows.length} channels`)
  ElMessage.success(t('settings.saved'))
}

function reset() {
  if (!auth.can('channel:write')) {
    ElMessage.error(t('auth.noPermission'))
    return
  }
  channelStore.resetDefaults()
  monitor.reinitAfterChannelsChange()
  audit.record('channel.reset', 'channels')
  ElMessage.success(t('channelsPage.reset'))
}
</script>

<template>
  <div class="view">
    <el-card shadow="never" class="card">
      <template #header>
        <span>{{ t('channelsPage.title') }}</span>
        <div class="actions">
          <el-button size="small" @click="reset">{{ t('channelsPage.reset') }}</el-button>
          <el-button type="primary" size="small" @click="save">{{ t('channelsPage.save') }}</el-button>
        </div>
      </template>

      <el-table :data="rows" border stripe style="width: 100%">
          <el-table-column :label="t('channelsPage.name')" min-width="140">
            <template #default="{ row }">
            <el-input v-model="row.name" maxlength="32" show-word-limit :disabled="!auth.can('channel:write')" />
            </template>
          </el-table-column>
        <el-table-column :label="t('channelsPage.device')" min-width="130">
          <template #default="{ row }">
            <el-input v-model="row.deviceId" maxlength="32" :disabled="!auth.can('channel:write')" />
          </template>
        </el-table-column>
        <el-table-column :label="t('channelsPage.unit')" width="100">
          <template #default="{ row }">
            <el-input v-model="row.unit" maxlength="12" :disabled="!auth.can('channel:write')" />
          </template>
        </el-table-column>
        <el-table-column :label="t('channelsPage.color')" width="120">
          <template #default="{ row }">
            <el-color-picker v-model="row.color" show-alpha :disabled="!auth.can('channel:write')" />
          </template>
        </el-table-column>
        <el-table-column :label="t('channelsPage.upper')" width="120">
          <template #default="{ row }">
            <el-input-number v-model="row.upper" :step="1" :max="1000" :min="-100" controls-position="right" :disabled="!auth.can('channel:write')" />
          </template>
        </el-table-column>
        <el-table-column :label="t('channelsPage.lower')" width="120">
          <template #default="{ row }">
            <el-input-number v-model="row.lower" :step="1" :max="1000" :min="-100" controls-position="right" :disabled="!auth.can('channel:write')" />
          </template>
        </el-table-column>
      </el-table>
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
  gap: 8px;
}

.actions {
  display: flex;
  gap: 8px;
}
</style>
