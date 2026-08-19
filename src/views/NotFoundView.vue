<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'

const { t } = useI18n()
const router = useRouter()
</script>

<template>
  <div class="wrap">
    <el-result icon="warning" :title="t('common.404')" sub-title="">
      <template #extra>
        <el-button type="primary" @click="router.push('/monitor')">{{ t('common.backHome') }}</el-button>
      </template>
    </el-result>
  </div>
</template>

<style scoped>
.wrap {
  min-height: 60vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 48px 16px;
}
</style>
