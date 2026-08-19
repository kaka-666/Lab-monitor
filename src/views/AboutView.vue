<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const { t } = useI18n()
</script>

<template>
  <div class="view">
    <el-card shadow="never" class="card">
      <template #header>
        <span>{{ t('about.title') }}</span>
      </template>
      <h3 class="h">{{ t('about.stack') }}</h3>
      <p class="p">
        Vue 3 · Vite · TypeScript · Vue Router · Pinia · vue-i18n · Element Plus · ECharts
      </p>
      <h3 class="h">{{ t('about.data') }}</h3>
      <p class="p">{{ t('about.p2') }}</p>
      <h3 class="h">{{ t('about.disclaimer') }}</h3>
      <p class="p warn">{{ t('about.p1') }}</p>
    </el-card>
  </div>
</template>

<style scoped>
.view {
  max-width: 720px;
}

.card {
  background: rgba(15, 23, 42, 0.55);
  border: 1px solid rgba(51, 65, 85, 0.55);
}

.h {
  margin: 16px 0 8px;
  font-size: 1rem;
}

.p {
  margin: 0 0 8px;
  line-height: 1.6;
  color: var(--el-text-color-regular);
}

.warn {
  color: #fbbf24;
}
</style>
