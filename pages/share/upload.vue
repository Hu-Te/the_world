<script setup lang="ts">
import { api } from './api'
import { describeExhibit, genericTitle, inspectHtml, SAMPLE_BYTES, type HtmlProfile } from '~/utils/exhibits'
import './share.css'

const route = useRoute()
const title = ref('')
const slug = ref('')
const summary = ref('')
const file = ref<File | null>(null)
const error = ref('')
const done = ref(false)
const savedSlug = ref('')
const addressChanged = ref(false)
const busy = ref(false)
const profile = shallowRef<HtmlProfile>()
const entrance = computed(() =>
  describeExhibit(
    {
      title: title.value,
      slug: slug.value || 'preview',
      summary: summary.value,
      featured: false,
      updatedAt: 0,
    },
    profile.value,
  ),
)
let autoTitle = ''
let autoSlug = ''

function editSlug() {
  autoSlug = ''
  error.value = ''
}

async function pick(event: Event) {
  error.value = ''
  const input = event.target as HTMLInputElement
  const selected = input.files?.[0] ?? null
  file.value = selected
  profile.value = undefined
  if (!selected) return
  const basename = selected.name.replace(/\.(html?|zip)$/i, '').slice(0, 80)
  if (/\.html?$/i.test(selected.name)) {
    const source = await selected
      .slice(0, SAMPLE_BYTES)
      .text()
      .catch(() => '')
    if (file.value !== selected) return
    profile.value = inspectHtml(source)
  }
  if (!title.value || title.value === autoTitle) {
    const detected = profile.value?.title
    autoTitle = detected && !genericTitle.test(detected) ? detected : basename
    title.value = autoTitle
  }
  if (!route.query.pageId && (!slug.value || slug.value === autoSlug)) {
    const path = basename
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .slice(0, 48)
      .replace(/^-+|-+$/g, '')
    const suffix = (profile.value?.hash ?? selected.lastModified).toString(36)
    autoSlug = `${path.length >= 3 && !genericTitle.test(path) ? path : 'work'}-${suffix}`
    slug.value = autoSlug
  }
}

async function submit() {
  if (busy.value || done.value) return
  error.value = ''
  if (!file.value) {
    error.value = '请选择 .html 或 .zip'
    return
  }
  const body = new FormData()
  const requestedSlug = slug.value
  body.set('file', file.value)
  body.set('title', title.value)
  body.set('slug', requestedSlug)
  body.set('summary', summary.value)
  const pageId = route.query.pageId
  if (typeof pageId === 'string' && pageId) body.set('pageId', pageId)
  else if (autoSlug && requestedSlug === autoSlug) body.set('autoSlug', 'true')
  busy.value = true
  try {
    const result = await api<{ slug: string }>('/api/pages', { method: 'POST', body })
    savedSlug.value = result.slug || requestedSlug
    addressChanged.value = !pageId && savedSlug.value !== requestedSlug
    done.value = true
  } catch (err) {
    error.value = err instanceof Error ? err.message : '上传失败'
    if (error.value.includes('登录')) await navigateTo('/share/login')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="share">
    <main>
      <ShareNav />
      <h1>上传 HTML 作品</h1>
      <p class="note warn">仅支持不依赖同源 Cookie 或 localStorage 的静态网页。</p>
      <article v-if="done" role="status">
        <h2>草稿已保存</h2>
        <p v-if="savedSlug" class="saved-address">
          {{ addressChanged ? '原地址已占用，已自动分配新地址' : '发布后可访问' }}：/p/{{ savedSlug }}/
        </p>
        <p>请在「我的作品」中提交审核。审核通过并标为优秀后，作品才会在主站展示。</p>
        <NuxtLink class="upload-link" to="/share/mine">前往我的作品 →</NuxtLink>
      </article>
      <form v-else @submit.prevent="submit">
        <label>文件（HTML、HTM 或 ZIP）<input type="file" accept=".html,.htm,.zip" required @change="pick" /></label>
        <UploadEntrance v-if="profile && !route.query.pageId" :work="entrance" />
        <p v-else-if="file" class="note">作品发布后，展厅将根据入口 HTML 自动生成 3D 预览。</p>
        <label>标题 <input v-model.trim="title" maxlength="80" :required="!route.query.pageId" /></label>
        <label v-if="!route.query.pageId"
          >作品地址
          <input
            v-model.trim="slug"
            placeholder="my-page"
            maxlength="64"
            required
            pattern="[a-z0-9\-]{3,64}"
            title="3 至 64 位小写字母、数字或连字符"
            @input="editSlug"
          />
          <small>3 至 64 位小写字母、数字或连字符，公开后可通过 /p/{{ slug || 'my-page' }}/ 访问。</small>
        </label>
        <label>摘要 <input v-model="summary" maxlength="200" /></label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button type="submit" :disabled="busy">{{ busy ? '正在上传…' : '保存草稿' }}</button>
      </form>
    </main>
  </div>
</template>

<style scoped>
.saved-address {
  overflow-wrap: anywhere;
}
</style>
