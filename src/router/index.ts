import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '../layouts/MainLayout.vue'
import { useAuthStore } from '../stores/auth'
import type { Permission } from '../types/domain'

export const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('../views/LoginView.vue'),
      meta: { public: true },
    },
    {
      path: '/',
      component: MainLayout,
      meta: { requiresAuth: true },
      redirect: '/monitor',
      children: [
        {
          path: 'monitor',
          name: 'monitor',
          component: () => import('../views/MonitorView.vue'),
          meta: { titleKey: 'nav.monitor' },
        },
        {
          path: 'settings',
          name: 'settings',
          component: () => import('../views/SettingsView.vue'),
          meta: { titleKey: 'nav.settings' },
        },
        {
          path: 'settings/channels',
          name: 'channels',
          component: () => import('../views/ChannelSettingsView.vue'),
          meta: { titleKey: 'nav.channels', permission: 'channel:write' satisfies Permission },
        },
        {
          path: 'alarms',
          name: 'alarms',
          component: () => import('../views/AlarmsView.vue'),
          meta: { titleKey: 'nav.alarms' },
        },
        {
          path: 'history',
          name: 'history',
          component: () => import('../views/HistoryView.vue'),
          meta: { titleKey: 'nav.history' },
        },
        {
          path: 'audit',
          name: 'audit',
          component: () => import('../views/AuditView.vue'),
          meta: { titleKey: 'nav.audit', permission: 'audit:read' satisfies Permission },
        },
        {
          path: 'about',
          name: 'about',
          component: () => import('../views/AboutView.vue'),
          meta: { titleKey: 'nav.about' },
        },
      ],
    },
    {
      path: '/:pathMatch(.*)*',
      name: 'not-found',
      component: () => import('../views/NotFoundView.vue'),
    },
  ],
})

router.beforeEach((to) => {
  const auth = useAuthStore()
  if (to.meta.public && to.name === 'login' && auth.isAuthenticated) return '/monitor'
  if (to.meta.requiresAuth && !auth.isAuthenticated) return '/login'
  const permission = to.meta.permission as Permission | undefined
  if (permission && !auth.can(permission)) return '/monitor'
  return true
})
