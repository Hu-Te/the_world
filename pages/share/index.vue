<script setup lang="ts">
import { api, type PublicPage } from './api'
import { describeExhibit } from '~/utils/exhibits'
import { studioPages } from '~/composables/useStudio'
import './share.css'

useHead({ title: '作品星系 · HUTE 公开目录' })

const pages = shallowRef<PublicPage[]>([])
const aliases = reactive(new Map<string, string>())
const loading = ref(true)
const error = ref('')
const query = ref('')
const featured = ref(false)
const limit = ref(12)
const life = new AbortController()
const works = computed(() =>
  pages.value.map((page) => {
    const work = describeExhibit(page)
    return { page, ...work, title: aliases.get(page.slug) || work.title }
  }),
)
const featuredCount = computed(() => works.value.filter((work) => work.featured).length)
const filtered = computed(() => {
  const words = query.value.trim().toLowerCase().split(/\s+/)
  return works.value.filter((work) => {
    if (featured.value && !work.featured) return false
    const text = [work.name, work.title, work.href, work.subtitle].join(' ').toLowerCase()
    return words.every((word) => text.includes(word))
  })
})
watch([query, featured], () => {
  limit.value = 12
})

async function load() {
  error.value = ''
  loading.value = true
  try {
    pages.value = await studioPages<PublicPage>('/api/pages/public', life.signal)
  } catch (err) {
    if (!life.signal.aborted) error.value = err instanceof Error ? err.message : '加载失败'
  } finally {
    loading.value = false
  }
}
onMounted(load)
onBeforeUnmount(() => life.abort())

function explore() {
  const items = filtered.value
  if (items.length) window.open(items[Math.floor(Math.random() * items.length)].href, '_blank', 'noopener,noreferrer')
}

function htmlFilename(title: string, slug: string) {
  const name = title
    .replace(/[\p{Cc}\p{Cf}]/gu, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .trim()
    .replace(/\.html?$/i, '')
    .replace(/[. ]+$/, '')
  return `${name || slug}.html`
}

function resetFilters() {
  query.value = ''
  featured.value = false
}

const dialog = ref<HTMLDialogElement>()
const slug = ref('')
const note = ref('')
const sent = ref(false)
const sending = ref(false)
const reportError = ref('')

function openReport(id = '') {
  slug.value = id
  note.value = reportError.value = ''
  sent.value = false
  dialog.value?.showModal()
}

async function report() {
  if (sending.value || !slug.value || !note.value) return
  sending.value = true
  reportError.value = ''
  try {
    await api('/api/reports', { method: 'POST', body: JSON.stringify({ slug: slug.value, note: note.value }) })
    sent.value = true
  } catch (err) {
    reportError.value = err instanceof Error ? err.message : '提交失败'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <div class="share cosmos">
    <main>
      <ShareNav />
      <header class="galaxy">
        <GalaxyCore />
        <div class="intro">
          <div class="kicker" aria-hidden="true">
            <svg viewBox="0 0 32 32" fill="currentColor">
              <path d="M16 0Q17 15 32 16Q17 17 16 32Q15 17 0 16Q15 15 16 0" />
            </svg>
            PUBLIC GALLERY
          </div>
          <h1>作品星系</h1>
          <button v-if="pages.length || loading" class="explore" :disabled="!filtered.length" @click="explore">
            <svg
              viewBox="0 0 24 24"
              width="19"
              height="19"
              fill="none"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
              aria-hidden="true"
            >
              <path
                d="M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3.4-1.4 4.6-3.2M14.2 9C15.3 7.3 16.5 6 18 6h3m-3-3 3 3-3 3"
              />
            </svg>
            {{ filtered.length === 1 ? '进入作品' : '随机探索' }}
          </button>
          <NuxtLink v-else class="explore" to="/">返回展厅 <StudioIcon name="arrow" /></NuxtLink>
        </div>
      </header>
      <div class="browse">
        <div class="modes" role="group" aria-label="作品筛选">
          <button :aria-pressed="!featured" @click="featured = false">
            全部作品 <span>{{ pages.length }}</span>
          </button>
          <button :aria-pressed="featured" @click="featured = true">
            <StudioIcon name="star" />优秀作品 <span>{{ featuredCount }}</span>
          </button>
        </div>
        <label class="find">
          <StudioIcon name="search" />
          <input v-model="query" type="search" aria-label="搜索作品" placeholder="搜索作品或地址" />
        </label>
      </div>
      <div v-if="loading" class="constellation" aria-label="加载作品" aria-busy="true">
        <div v-for="i in 3" :key="i" class="loading-tile" />
      </div>
      <div v-else-if="error" class="blank" role="alert">
        <p>{{ error }}</p>
        <button @click="load">重新加载</button>
      </div>
      <template v-else-if="filtered.length">
        <div class="constellation">
          <article v-for="work in filtered.slice(0, limit)" :key="work.slug" :style="{ '--glow': work.accent }">
            <a
              class="open-work"
              :href="work.href"
              target="_blank"
              rel="noopener noreferrer"
              :aria-label="`打开作品：${work.title}`"
            >
              <div class="model">
                <StudioCover :item="work.page" published interactive @title="aliases.set(work.slug, $event)" />
              </div>
              <span v-if="work.featured" class="honor"><StudioIcon name="star" />优秀</span>
              <div class="caption">
                <div>
                  <h2 :title="work.title">{{ work.title }}</h2>
                  <p :title="work.subtitle || work.href">{{ work.subtitle || work.href }}</p>
                </div>
                <span class="launch"><StudioIcon name="arrow" /></span>
              </div>
            </a>
            <div class="card-tools">
              <button
                class="flag"
                title="举报作品"
                :aria-label="`举报作品：${work.title}`"
                @click="openReport(work.slug)"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="1.7"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M5 22V4c5-6 9 5 15-1v12c-6 5-10-6-15 0" />
                </svg>
              </button>
              <a
                class="download"
                :href="`${work.href}index.html`"
                :download="htmlFilename(work.title, work.slug)"
                :aria-label="`下载 HTML：${work.title}`"
                title="下载 HTML 文件（不含外部资源）"
              >
                <StudioIcon name="download" />下载
              </a>
            </div>
          </article>
        </div>
        <button v-if="filtered.length > limit" class="more" @click="limit += 12">
          更多作品 · 还有 {{ filtered.length - limit }} 件
        </button>
      </template>
      <div v-else class="blank" role="status">
        <p>{{ query.trim() ? '没有找到匹配的作品' : featured ? '还没有优秀作品' : '还没有公开作品' }}</p>
        <button v-if="query || featured" @click="resetFilters">查看全部</button>
        <NuxtLink v-else to="/share/upload">上传第一件作品 ↗</NuxtLink>
      </div>
      <footer>
        <span>作品由用户上传，非官方终端。仅优秀作品在主站展出。</span>
        <button @click="openReport()">举报作品</button>
      </footer>
      <dialog
        ref="dialog"
        aria-labelledby="report-title"
        @click.self="!sending && dialog?.close()"
        @cancel="sending && $event.preventDefault()"
      >
        <form @submit.prevent="report">
          <h2 id="report-title">举报作品</h2>
          <p v-if="sent" role="status">举报已记录，感谢反馈。</p>
          <template v-else>
            <label
              >作品地址标识<input v-model.trim="slug" required placeholder="例如 /p/my-page/ 中的 my-page"
            /></label>
            <label>举报说明<textarea v-model.trim="note" required rows="4" /></label>
            <p v-if="reportError" class="error" role="alert">{{ reportError }}</p>
          </template>
          <div class="buttons">
            <button type="button" :disabled="sending" @click="dialog?.close()">{{ sent ? '关闭' : '取消' }}</button>
            <button v-if="!sent" type="submit" :disabled="sending || !slug || !note">
              {{ sending ? '提交中…' : '提交举报' }}
            </button>
          </div>
        </form>
      </dialog>
    </main>
  </div>
</template>

<style scoped src="~/assets/cosmos.css"></style>
