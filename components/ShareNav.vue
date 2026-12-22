<script setup lang="ts">
import { api, type Me } from '~/pages/share/api'

const emit = defineEmits<{ account: [me: Me | null] }>()
const me = ref<Me | null>()
const error = ref('')

onMounted(async () => {
  try {
    me.value = await api<Me>('/api/auth/me')
  } catch {
    me.value = null
  }
  emit('account', me.value)
})

const admin = computed(() => me.value?.role === 'ADMIN')
const user = computed(() => me.value?.role === 'USER')

async function logout() {
  try {
    await api('/api/auth/logout', { method: 'POST' })
    me.value = null
    await navigateTo('/')
  } catch {
    error.value = '退出失败，请重试'
  }
}
</script>

<template>
  <nav aria-label="工作台导航">
    <NuxtLink to="/" class="studio-logo" aria-label="HUTE 主站">
      <svg viewBox="0 0 50 34" width="32" fill="currentColor" aria-hidden="true">
        <path d="M11 1h10L10 33H0zM26 1h9l-4 11H18l-3 9h13l-4 12h-9zM40 1h10L39 33H29z" /></svg
      >HUTE
    </NuxtLink>
    <div class="studio-links">
      <NuxtLink to="/">展厅</NuxtLink>
      <NuxtLink to="/share">公开目录</NuxtLink>
      <template v-if="user || admin">
        <NuxtLink to="/share/mine">我的作品</NuxtLink>
        <NuxtLink v-if="admin" to="/share/review">管理中心</NuxtLink>
        <NuxtLink v-if="!['/share/mine', '/share/review'].includes($route.path)" to="/share/upload">上传</NuxtLink>
      </template>
    </div>
    <div v-if="me" class="studio-user">
      <span class="avatar" :title="me.email">{{ me.email?.[0]?.toUpperCase() || 'H' }}</span>
      <span class="identity" :title="me.email">{{ me.email?.split('@')[0] || (admin ? '管理员' : '创作者') }}</span>
      <button type="button" aria-label="退出登录" title="退出登录" @click="logout"><StudioIcon name="exit" /></button>
      <span v-if="error" role="alert">{{ error }}</span>
    </div>
    <div v-else-if="me === null" class="studio-user">
      <NuxtLink to="/share/apply">申请账号</NuxtLink>
      <NuxtLink to="/share/login">登录</NuxtLink>
    </div>
  </nav>
</template>
