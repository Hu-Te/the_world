<script setup lang="ts">
import { sealPassword } from '~/utils/sealPassword'
import { api } from './api'
import './share.css'

const email = ref('')
const password = ref('')
const error = ref('')
const sent = ref(false)

async function apply() {
  error.value = ''
  try {
    await api('/api/auth/apply', {
      method: 'POST',
      body: JSON.stringify({ email: email.value, password: await sealPassword(password.value) }),
    })
    sent.value = true
  } catch (err) {
    error.value = err instanceof Error ? err.message : '申请失败'
  }
}
</script>

<template>
  <div class="share">
    <main>
      <ShareNav />
      <h1>申请账号</h1>
      <p class="note">提交后由管理员开通。开通前无法登录，也不能上传页面。</p>
      <p v-if="sent" class="note">已提交，请等待审核。通过后用同一邮箱登录。</p>
      <form v-else @submit.prevent="apply">
        <label>邮箱 <input v-model="email" type="email" autocomplete="username" required /></label>
        <label>密码 <input v-model="password" type="password" autocomplete="new-password" minlength="8" required /></label>
        <p v-if="error" class="error">{{ error }}</p>
        <button type="submit">提交申请</button>
      </form>
    </main>
  </div>
</template>
