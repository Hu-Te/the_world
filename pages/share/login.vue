<script setup lang="ts">
import { sealPassword } from '~/utils/sealPassword'
import { api, type Me } from './api'
import './share.css'

const email = ref('')
const password = ref('')
const error = ref('')

async function login() {
  error.value = ''
  try {
    const me = await api<Me>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: email.value, password: await sealPassword(password.value) }),
    })
    await navigateTo(me.role === 'ADMIN' ? '/share/review' : '/share/mine')
  } catch (err) {
    error.value = err instanceof Error ? err.message : '登录失败'
  }
}
</script>

<template>
  <div class="share">
    <main>
      <ShareNav />
      <h1>登录</h1>
      <p class="note">还没有账号？<NuxtLink to="/share/apply">申请开通</NuxtLink>。审核通过后才能登录。</p>
      <form @submit.prevent="login">
        <label>邮箱 <input v-model="email" type="email" autocomplete="username" required /></label>
        <label>密码 <input v-model="password" type="password" autocomplete="current-password" required /></label>
        <p v-if="error" class="error">{{ error }}</p>
        <button type="submit">登录</button>
      </form>
    </main>
  </div>
</template>
