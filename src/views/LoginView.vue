<script setup lang="ts">
import { Lock, User } from '@element-plus/icons-vue'
import { ElMessage } from 'element-plus/es/components/message/index'
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '../stores/auth'
import type { UserRole } from '../types/domain'

const { t } = useI18n()
const router = useRouter()
const auth = useAuthStore()
const form = reactive({ username: 'operator', password: 'operator123' })
const loading = ref(false)

function fillRole(role: UserRole) {
  form.username = role
  form.password = `${role}123`
}

async function submit() {
  loading.value = true
  const ok = await auth.authenticate(form.username, form.password)
  loading.value = false
  if (!ok) {
    ElMessage.error(t('auth.invalid'))
    return
  }
  ElMessage.success(t('auth.welcome', { name: auth.user?.name ?? '' }))
  void router.replace('/monitor')
}
</script>

<template>
  <main class="login-page">
    <section class="login-panel" aria-labelledby="login-title">
      <div class="brand-mark"><el-icon><User /></el-icon></div>
      <h1 id="login-title">{{ t('app.title') }}</h1>
      <p class="subtitle">{{ t('auth.subtitle') }}</p>
      <el-form :model="form" label-position="top" @submit.prevent="submit">
        <el-form-item :label="t('auth.username')">
          <el-input v-model="form.username" autocomplete="username">
            <template #prefix><el-icon><User /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-form-item :label="t('auth.password')">
          <el-input v-model="form.password" type="password" show-password autocomplete="current-password">
            <template #prefix><el-icon><Lock /></el-icon></template>
          </el-input>
        </el-form-item>
        <el-button type="primary" class="submit" :loading="loading" @click="submit">
          {{ t('auth.login') }}
        </el-button>
      </el-form>
      <div class="demo-roles">
        <span>{{ t('auth.demoAccounts') }}</span>
        <el-button v-for="role in (['admin', 'operator', 'viewer'] as UserRole[])" :key="role" text size="small" @click="fillRole(role)">
          {{ t(`auth.roles.${role}`) }}
        </el-button>
      </div>
    </section>
  </main>
</template>

<style scoped>
.login-page {
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 24px;
  background: #08111f;
}

.login-panel {
  width: min(420px, 100%);
  padding: 32px;
  border: 1px solid rgba(71, 85, 105, 0.7);
  border-radius: 8px;
  background: rgba(15, 23, 42, 0.92);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.28);
}

.brand-mark {
  width: 42px;
  height: 42px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #5ad8a6;
  background: rgba(90, 216, 166, 0.12);
  font-size: 22px;
}

h1 {
  margin: 18px 0 4px;
  font-size: 1.5rem;
}

.subtitle {
  margin: 0 0 24px;
  color: var(--el-text-color-secondary);
  font-size: 0.9rem;
}

.submit {
  width: 100%;
  margin-top: 8px;
}

.demo-roles {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 18px;
  padding-top: 14px;
  border-top: 1px solid rgba(71, 85, 105, 0.5);
  color: var(--el-text-color-secondary);
  font-size: 0.78rem;
}
</style>
