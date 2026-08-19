<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { useAuditStore } from '../stores/audit'

const { t } = useI18n()
const auditStore = useAuditStore()
const { records } = storeToRefs(auditStore)
const query = ref('')

const filtered = computed(() => {
  const value = query.value.trim().toLowerCase()
  if (!value) return records.value
  return records.value.filter((record) => `${record.userName} ${record.action} ${record.resource} ${record.detail ?? ''}`.toLowerCase().includes(value))
})

function timeStr(ts: number) {
  return new Date(ts).toLocaleString()
}
</script>

<template>
  <div class="view">
    <el-card shadow="never" class="card">
      <template #header>
        <span>{{ t('audit.title') }}</span>
        <el-input v-model="query" :placeholder="t('audit.search')" clearable size="small" style="width: 240px" />
      </template>
      <el-empty v-if="!filtered.length" :description="t('audit.empty')" />
      <el-table v-else :data="filtered" stripe border style="width: 100%">
        <el-table-column :label="t('audit.time')" min-width="180">
          <template #default="{ row }">{{ timeStr(row.ts) }}</template>
        </el-table-column>
        <el-table-column :label="t('audit.user')" prop="userName" width="130" />
        <el-table-column :label="t('audit.action')" prop="action" min-width="180" />
        <el-table-column :label="t('audit.resource')" prop="resource" min-width="170" />
        <el-table-column :label="t('audit.detail')" prop="detail" min-width="180" />
      </el-table>
    </el-card>
  </div>
</template>

<style scoped>
.view { max-width: 1100px; }
.card {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(51, 65, 85, 0.55);
}
.card :deep(.el-card__header) {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
</style>
