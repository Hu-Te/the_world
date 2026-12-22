<script setup lang="ts" generic="T extends { title?: string; slug?: string; summary?: string; email?: string }">
import type { StudioState } from '~/composables/useStudio'
import { mb } from '~/pages/share/api'
import '~/pages/share/share.css'
import '~/assets/studio.css'

const props = defineProps<{
  state: StudioState
  admin?: boolean
  tabs: { key: string; label: string; count?: number }[]
  rows: T[]
  empty: string
}>()
const tab = defineModel<string>({ required: true })
const query = ref('')
const list = ref(false)
const limit = ref(12)
const confirm = ref<HTMLDialogElement>()
const heading = computed(() => (props.admin ? '管理中心' : '我的作品'))
const storage = computed(() => props.state.me)
const aliases = reactive<Record<string, string>>({})
const filtered = computed(() => {
  const words = query.value.toLowerCase().trim().split(/\s+/)
  return props.rows.filter((item) => {
    const text = [item.title, item.slug, item.email, item.summary, item.slug && aliases[item.slug]]
      .join(' ')
      .toLowerCase()
    return words.every((word) => text.includes(word))
  })
})
watch(tab, () => {
  query.value = ''
  limit.value = 12
})
watch(query, () => {
  limit.value = 12
})
watch(
  () => props.state.action,
  (value) => {
    if (value) confirm.value?.showModal()
    else confirm.value?.close()
  },
  { flush: 'post' },
)
function setAlias(slug: string, name: string) {
  aliases[slug] = name
}
useHead(() => ({ title: `${heading.value} · HUTE` }))
</script>

<template>
  <div class="share studio" :class="{ admin }">
    <main>
      <ShareNav @account="state.account" />
      <header class="studio-hero">
        <StudioTide :admin="!!admin" />
        <div class="studio-heading">
          <h1>{{ heading }}</h1>
          <slot name="description">
            <div v-if="storage" class="storage">
              <StudioIcon name="storage" />
              <progress aria-label="存储空间使用量" :max="Math.max(1, storage.quotaBytes)" :value="storage.usedBytes" />
              <span>已用 {{ mb(storage.usedBytes) }} / {{ mb(storage.quotaBytes) }} MB</span>
            </div>
          </slot>
        </div>
        <NuxtLink class="upload-link" to="/share/upload"><StudioIcon name="upload" />上传 HTML 作品</NuxtLink>
      </header>
      <div class="library-tools">
        <div class="filters" role="group" aria-label="筛选内容">
          <button v-for="it in tabs" :key="it.key" :aria-pressed="tab === it.key" @click="tab = it.key">
            {{ it.label }} <span v-if="it.count !== undefined">{{ it.count }}</span>
          </button>
        </div>
        <slot v-if="$slots.utilities" name="utilities" />
        <div v-else class="utilities">
          <label class="search-box">
            <StudioIcon name="search" />
            <input
              v-model="query"
              type="search"
              :placeholder="tab === 'accounts' ? '搜索邮箱' : '搜索标题或地址'"
              aria-label="搜索当前分类"
            />
          </label>
          <div v-if="tab !== 'accounts'" class="layout-switch" role="group" aria-label="排列方式">
            <button aria-label="卡片视图" title="卡片视图" :aria-pressed="!list" @click="list = false">
              <StudioIcon name="grid" />
            </button>
            <button aria-label="列表视图" title="列表视图" :aria-pressed="list" @click="list = true">
              <StudioIcon name="list" />
            </button>
          </div>
          <button
            class="refresh"
            title="刷新"
            aria-label="刷新"
            :disabled="state.loading || state.busy"
            @click="state.load"
          >
            <StudioIcon name="refresh" />
          </button>
        </div>
      </div>
      <p v-if="state.error" role="alert" class="feedback error">
        {{ state.error }} <button v-if="state.failed" @click="state.load">重试</button>
      </p>
      <div v-if="state.notice" role="status" class="feedback success">
        <StudioIcon name="check" />{{ state.notice }}<slot name="notice" />
      </div>
      <slot v-if="$slots.panel" name="panel" />
      <div v-else-if="state.loading && !rows.length" class="collection" aria-label="加载中" aria-busy="true">
        <div v-for="n in 3" :key="n" class="placeholder" />
      </div>
      <template v-else-if="filtered.length">
        <div :key="tab" class="collection" :class="{ rows: list || tab === 'accounts' }" :aria-busy="state.loading">
          <slot :items="filtered.slice(0, limit)" :aliases="aliases" :alias="setAlias" />
        </div>
        <button v-if="limit < filtered.length" class="more" @click="limit += 12">
          显示更多 · 还有 {{ filtered.length - limit }} 项
        </button>
      </template>
      <div v-else-if="!state.failed" class="studio-empty">
        <svg viewBox="-70 -46 140 92" width="148" fill="none" aria-hidden="true">
          <g transform="rotate(-19)">
            <ellipse
              v-for="i in 26"
              :key="i"
              :rx="18 + i * 0.68"
              ry="27"
              :transform="`rotate(${i * 6})`"
              stroke="currentColor"
              stroke-opacity=".55"
              stroke-width=".65"
            />
            <ellipse rx="62" ry="12" stroke="currentColor" stroke-dasharray="3 4" />
            <circle cx="60" r="3" fill="white" />
          </g>
        </svg>
        <h2>{{ query.trim() ? '没有匹配的结果' : empty }}</h2>
        <button v-if="query.trim()" @click="query = ''">清空搜索</button>
        <NuxtLink v-else-if="!admin && tab === 'all'" to="/share/upload">上传第一件作品 →</NuxtLink>
      </div>
      <footer v-if="admin && !$slots.panel" class="studio-foot">
        用户上传内容，非官方终端。只有标为优秀的公开作品才会出现在主站。
      </footer>
      <dialog
        ref="confirm"
        class="confirmation"
        aria-labelledby="action-heading"
        @cancel.prevent="state.cancel"
        @keydown.esc.prevent="state.cancel"
        @click.self="state.cancel"
      >
        <div v-if="state.action">
          <h2 id="action-heading">{{ state.action.title }}</h2>
          <p>{{ state.action.message }}</p>
          <div class="actions">
            <button autofocus :disabled="state.busy" @click="state.cancel">取消</button>
            <button
              :class="state.action.danger ? 'destructive' : 'primary'"
              :disabled="state.busy"
              @click="state.action.run()"
            >
              {{ state.busy ? '处理中…' : state.action.label }}
            </button>
          </div>
        </div>
      </dialog>
      <slot name="overlay" />
    </main>
  </div>
</template>
