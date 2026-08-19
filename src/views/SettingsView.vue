<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useI18n } from 'vue-i18n'
import { ref, watch } from 'vue'
import { getLiveWsUrl } from '../services/realtime'
import { useAppearanceStore } from '../stores/appearance'
import type { FontFamilyKey, FontSizeStep } from '../stores/appearance'
import { useMonitorStore } from '../stores/monitor'
import { useAuthStore } from '../stores/auth'

const { t } = useI18n()
const appearance = useAppearanceStore()
const monitor = useMonitorStore()
const auth = useAuthStore()
const { locale, fontFamily, fontSizeStep, sampleIntervalMs, maxPoints, alarmThrottleMs } =
  storeToRefs(appearance)
const { useSimulation, liveConnected } = storeToRefs(monitor)

const liveWsUrl = getLiveWsUrl()
const canWrite = () => auth.can('settings:write')

const savedFlash = ref(false)
watch(
  () => [
    locale.value,
    fontFamily.value,
    fontSizeStep.value,
    sampleIntervalMs.value,
    maxPoints.value,
    alarmThrottleMs.value,
  ],
  () => {
    savedFlash.value = true
    window.setTimeout(() => {
      savedFlash.value = false
    }, 1200)
  }
)
</script>

<template>
  <div class="view">
    <el-card shadow="never" class="card">
      <template #header>
        <span>{{ t('settings.title') }}</span>
        <el-tag v-if="savedFlash" type="success" size="small" class="tag-saved">{{
          t('settings.saved')
        }}</el-tag>
      </template>

      <el-form label-width="160px" class="form">
        <el-form-item :label="t('settings.dataSource')">
          <el-switch
            :model-value="useSimulation"
            inline-prompt
            :active-text="t('monitor.simDataOn')"
            :inactive-text="t('monitor.simDataOff')"
            :disabled="!canWrite()"
            @update:model-value="monitor.setUseSimulation($event === true)"
          />
          <span v-if="!useSimulation" class="hint block-hint">
            <el-tag :type="liveConnected ? 'success' : 'warning'" size="small" class="live-tag">
              {{ liveConnected ? t('monitor.liveConnected') : t('monitor.liveDisconnected') }}
            </el-tag>
            {{ t('settings.liveWsHint', { url: liveWsUrl }) }}
          </span>
        </el-form-item>

        <el-form-item :label="t('settings.language')">
            <el-radio-group :model-value="locale" :disabled="!canWrite()" @update:model-value="appearance.setLocale($event as 'zh' | 'en')">
            <el-radio-button value="zh">中文</el-radio-button>
            <el-radio-button value="en">English</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item :label="t('settings.fontFamily')">
          <el-select
            :model-value="fontFamily"
            :disabled="!canWrite()"
            style="width: 280px"
            @update:model-value="appearance.setFontFamily($event as FontFamilyKey)"
          >
            <el-option :label="t('settings.fontSystem')" value="system" />
            <el-option :label="t('settings.fontSans')" value="sans" />
            <el-option :label="t('settings.fontMono')" value="mono" />
          </el-select>
        </el-form-item>

        <el-form-item :label="t('settings.fontSize')">
          <el-radio-group
            :model-value="fontSizeStep"
            :disabled="!canWrite()"
            @update:model-value="appearance.setFontSizeStep($event as FontSizeStep)"
          >
            <el-radio-button value="s">{{ t('settings.sizeS') }}</el-radio-button>
            <el-radio-button value="m">{{ t('settings.sizeM') }}</el-radio-button>
            <el-radio-button value="l">{{ t('settings.sizeL') }}</el-radio-button>
          </el-radio-group>
        </el-form-item>

        <el-form-item :label="t('settings.sampleInterval')">
          <el-slider
            :model-value="sampleIntervalMs"
            :min="200"
            :max="3000"
            :step="100"
            show-stops
            :disabled="!useSimulation || !canWrite()"
            style="max-width: 420px"
            @update:model-value="canWrite() && appearance.setSampleIntervalMs($event as number)"
          />
          <span class="hint">
            {{ sampleIntervalMs }} ms ·
            {{
              useSimulation ? t('settings.hintInterval') : t('settings.hintIntervalLive')
            }}
          </span>
        </el-form-item>

        <el-form-item :label="t('settings.maxPoints')">
          <el-slider
            :model-value="maxPoints"
            :disabled="!canWrite()"
            :min="100"
            :max="2000"
            :step="20"
            style="max-width: 420px"
            @update:model-value="appearance.setMaxPoints($event as number)"
          />
          <span class="hint">{{ maxPoints }} · {{ t('settings.hintPoints') }}</span>
        </el-form-item>

        <el-form-item :label="t('settings.alarmThrottle')">
          <el-slider
            :model-value="alarmThrottleMs"
            :disabled="!canWrite()"
            :min="1000"
            :max="60000"
            :step="1000"
            show-stops
            style="max-width: 420px"
            @update:model-value="appearance.setAlarmThrottleMs($event as number)"
          />
          <span class="hint">
            {{ (alarmThrottleMs / 1000).toFixed(0) }} s · {{ t('settings.hintAlarmThrottle') }}
          </span>
        </el-form-item>
      </el-form>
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

.card :deep(.el-card__header) {
  display: flex;
  align-items: center;
  gap: 12px;
}

.tag-saved {
  margin-left: auto;
}

.form {
  padding-top: 8px;
}

.hint {
  display: block;
  margin-top: 8px;
  font-size: 0.8rem;
  color: var(--el-text-color-secondary);
}

.block-hint {
  line-height: 1.5;
}

.live-tag {
  margin-right: 8px;
  vertical-align: middle;
}
</style>
