<script setup lang="ts">
import {
  DataAnalysis,
  Document,
  Clock,
  Histogram,
  List,
  Setting,
  SwitchButton,
} from '@element-plus/icons-vue'
import en from 'element-plus/es/locale/lang/en'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import { ElConfigProvider } from 'element-plus/es/components/config-provider/index'
import { storeToRefs } from 'pinia'
import { computed, onBeforeUnmount, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useAppearanceStore, applyAppearanceCss } from '../stores/appearance'
import { startLiveFeed, stopLiveFeed } from '../services/realtime'
import { useChannelStore } from '../stores/channel'
import { useMonitorStore } from '../stores/monitor'
import { useAuthStore } from '../stores/auth'
import { useRouter } from 'vue-router'

const { t, locale } = useI18n()
const route = useRoute()
const appearance = useAppearanceStore()
const channelStore = useChannelStore()
const monitor = useMonitorStore()
const auth = useAuthStore()
const router = useRouter()
const { locale: storeLocale, fontFamily, fontSizeStep, sampleIntervalMs, maxPoints } =
  storeToRefs(appearance)

const pageTitle = computed(() => {
  const key = route.meta.titleKey as string | undefined
  return key ? t(key) : t('app.title')
})

function syncI18n() {
  locale.value = storeLocale.value
}

let timer: ReturnType<typeof setInterval> | null = null

function restartTimer() {
  if (timer) clearInterval(timer)
  if (!monitor.useSimulation) return
  timer = setInterval(() => {
    if (monitor.simRunning) monitor.tickOnce()
  }, appearance.sampleIntervalMs)
}

function syncDataSource() {
  if (monitor.useSimulation) {
    stopLiveFeed()
    if (!monitor.initialized || Object.keys(monitor.series).length === 0) {
      monitor.initSeries()
    } else {
      monitor.ensureSeriesShape(channelStore.channels)
    }
    restartTimer()
  } else {
    if (timer) clearInterval(timer)
    timer = null
    if (!monitor.initialized) monitor.initEmptySeries()
    else monitor.ensureSeriesShape(channelStore.channels)
    startLiveFeed()
  }
}

onMounted(() => {
  syncI18n()
  applyAppearanceCss(document.documentElement, {
    fontFamily: appearance.fontFamily,
    fontSizeStep: appearance.fontSizeStep,
  })
  syncDataSource()
})

watch(storeLocale, () => {
  syncI18n()
})

watch([fontFamily, fontSizeStep], () => {
  applyAppearanceCss(document.documentElement, {
    fontFamily: appearance.fontFamily,
    fontSizeStep: appearance.fontSizeStep,
  })
})

watch(sampleIntervalMs, () => {
  if (monitor.useSimulation) restartTimer()
})

watch(
  () => monitor.useSimulation,
  () => {
    syncDataSource()
  }
)

watch(maxPoints, (n) => {
  monitor.trimToMaxPoints(n)
})

onBeforeUnmount(() => {
  if (timer) clearInterval(timer)
  stopLiveFeed()
})

const activeMenu = computed(() => route.path)

const elementLocale = computed(() => (storeLocale.value === 'zh' ? zhCn : en))

function logout() {
  auth.logout()
  void router.replace('/login')
}
</script>

<template>
  <el-config-provider :locale="elementLocale">
  <div class="shell dark">
    <el-container class="layout">
      <el-aside width="220px" class="aside">
        <div class="brand">
          <el-icon class="brand-icon"><DataAnalysis /></el-icon>
          <span class="brand-text">{{ t('app.title') }}</span>
        </div>
        <el-menu
          :router="true"
          :default-active="activeMenu"
          class="side-menu"
          background-color="transparent"
        >
          <el-menu-item index="/monitor">
            <el-icon><Histogram /></el-icon>
            <span>{{ t('nav.monitor') }}</span>
          </el-menu-item>

          <el-sub-menu index="settings-group">
            <template #title>
              <el-icon><Setting /></el-icon>
              <span>{{ t('nav.settings') }}</span>
            </template>
            <el-menu-item index="/settings">{{ t('nav.settings') }}</el-menu-item>
            <el-menu-item index="/settings/channels">{{ t('nav.channels') }}</el-menu-item>
          </el-sub-menu>

          <el-menu-item index="/alarms">
            <el-icon><SwitchButton /></el-icon>
            <span>{{ t('nav.alarms') }}</span>
          </el-menu-item>

          <el-menu-item index="/history">
            <el-icon><Clock /></el-icon>
            <span>{{ t('nav.history') }}</span>
          </el-menu-item>

          <el-menu-item v-if="auth.can('audit:read')" index="/audit">
            <el-icon><List /></el-icon>
            <span>{{ t('nav.audit') }}</span>
          </el-menu-item>

          <el-menu-item index="/about">
            <el-icon><Document /></el-icon>
            <span>{{ t('nav.about') }}</span>
          </el-menu-item>
        </el-menu>
      </el-aside>

      <el-container>
        <el-header class="top-header">
          <h2 class="page-title">{{ pageTitle }}</h2>
          <div class="header-tools">
            <div v-if="auth.user" class="user-context">
              <span class="user-name">{{ auth.user.name }}</span>
              <el-tag size="small" effect="plain">{{ t(`auth.roles.${auth.user.role}`) }}</el-tag>
              <el-button text size="small" @click="logout">{{ t('auth.logout') }}</el-button>
            </div>
            <span class="lang-label">{{ t('settings.language') }}</span>
            <el-select
              :model-value="storeLocale"
              size="small"
              class="lang-select"
              style="width: 110px"
              @update:model-value="appearance.setLocale($event as 'zh' | 'en')"
            >
              <el-option label="中文" value="zh" />
              <el-option label="English" value="en" />
            </el-select>
          </div>
        </el-header>
        <el-main class="main-wrap">
          <router-view v-slot="{ Component }">
            <transition name="fade" mode="out-in">
              <keep-alive :include="['MonitorView']">
                <component :is="Component" v-if="Component" />
              </keep-alive>
            </transition>
          </router-view>
        </el-main>
      </el-container>
    </el-container>
  </div>
  </el-config-provider>
</template>

<style scoped>
.shell {
  min-height: 100vh;
  background: linear-gradient(165deg, #0f172a 0%, #020617 45%, #0b1220 100%);
}

.layout {
  min-height: 100vh;
}

.aside {
  border-right: 1px solid rgba(51, 65, 85, 0.6);
  background: rgba(15, 23, 42, 0.85);
  display: flex;
  flex-direction: column;
}

.brand {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 20px 16px 12px;
  font-weight: 600;
  font-size: 0.95rem;
  color: var(--el-text-color-primary);
}

.brand-icon {
  font-size: 1.35rem;
  color: #5ad8a6;
}

.side-menu {
  border-right: none;
  flex: 1;
}

.top-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid rgba(51, 65, 85, 0.5);
  background: rgba(15, 23, 42, 0.4);
}

.page-title {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
}

.header-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.user-context {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-right: 8px;
  border-right: 1px solid rgba(71, 85, 105, 0.6);
}

.user-name {
  color: var(--el-text-color-primary);
  font-size: 0.82rem;
}

.lang-label {
  font-size: 0.8rem;
  color: var(--el-text-color-secondary);
}

.main-wrap {
  padding: 16px 20px 28px;
}

@media (max-width: 860px) {
  .aside {
    width: 64px !important;
  }

  .brand {
    justify-content: center;
    padding: 16px 8px 12px;
  }

  .brand-text,
  .side-menu :deep(.el-sub-menu__title span),
  .side-menu :deep(.el-menu-item span) {
    display: none;
  }

  .side-menu :deep(.el-menu-item),
  .side-menu :deep(.el-sub-menu__title) {
    justify-content: center;
    padding: 0 !important;
  }

  .main-wrap {
    padding: 12px;
  }

  .top-header {
    min-height: 60px;
    height: auto;
    padding: 8px 12px;
    flex-wrap: wrap;
    gap: 8px;
  }

  .page-title {
    flex-shrink: 0;
    white-space: nowrap;
    font-size: 0.95rem;
  }

  .header-tools {
    margin-left: auto;
    justify-content: flex-end;
    gap: 6px;
  }

  .lang-label {
    display: none;
  }

  .lang-select {
    width: 90px !important;
  }

  .user-context {
    border-right: 0;
    padding-right: 0;
  }

  .user-name,
  .user-context .el-tag {
    display: none;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.12s ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
