<script setup lang="ts">
import { api, type MinePage } from './api'
import { studioPages, useStudio } from '~/composables/useStudio'

const pages = ref<MinePage[]>([])
const tab = ref('all')
const state = useStudio(false, async (signal) => {
  pages.value = await studioPages<MinePage>('/api/pages/mine', signal)
})
const categories: Record<string, string> = {
  all: '全部',
  live: '已公开',
  DRAFT: '草稿',
  PENDING: '审核中',
  REJECTED: '已驳回',
}
function inTab(item: MinePage, key: string) {
  return key === 'all' || (key === 'live' ? item.live : item.openStatus === key)
}
const tabs = computed(() =>
  Object.entries(categories).map(([key, label]) => ({
    key,
    label,
    count: pages.value.filter((item) => inTab(item, key)).length,
  })),
)
const rows = computed(() => pages.value.filter((item) => inTab(item, tab.value)))
function submit(item: MinePage) {
  return state.execute(() => api(`/api/pages/${item.id}/submit`, { method: 'POST' }), '已提交审核')
}
function confirm(item: MinePage, remove: boolean) {
  const label = remove ? '删除' : '下架'
  state.action = {
    title: `${label}《${item.title}》？`,
    message: remove ? '作品及其草稿将被永久删除，此操作无法撤销。' : '公开地址将停止访问，作品将从展厅和公开目录移除。',
    label: `确认${label}`,
    danger: true,
    run: () =>
      state.execute(
        () => api(`/api/pages/${item.id}${remove ? '' : '/unpublish'}`, { method: remove ? 'DELETE' : 'POST' }),
        `作品已${label}`,
      ),
  }
}
</script>

<template>
  <StudioPanel
    v-model="tab"
    :state="state"
    :tabs="tabs"
    :rows="rows"
    :empty="tab === 'all' ? '还没有作品' : `暂无${categories[tab]}作品`"
  >
    <template #notice>
      <NuxtLink v-if="state.me?.role === 'ADMIN' && state.notice === '已提交审核'" to="/share/review"
        >前往审核 →</NuxtLink
      >
    </template>
    <template #default="{ items, aliases, alias }">
      <article v-for="item in items" :key="item.id">
        <div class="cover">
          <StudioCover :item="item" :published="item.live" @title="alias(item.slug, $event)" />
          <a
            v-if="item.live"
            :href="`/p/${item.slug}/`"
            target="_blank"
            rel="noreferrer"
            :aria-label="`打开${item.title}`"
            ><StudioIcon name="arrow"
          /></a>
        </div>
        <div class="badges">
          <span v-if="item.live" class="badge live">已公开</span>
          <span v-if="categories[item.openStatus]" class="badge" :class="item.openStatus">{{
            categories[item.openStatus]
          }}</span>
          <span v-else-if="!item.live" class="badge">未公开</span>
        </div>
        <div class="card-info">
          <h2 :title="item.title">{{ aliases[item.slug] || item.title }}</h2>
          <a v-if="item.live" :href="`/p/${item.slug}/`" target="_blank" rel="noreferrer"
            >/p/{{ item.slug }}/ <StudioIcon name="arrow"
          /></a>
          <p v-else>{{ item.slug }}</p>
          <p v-if="item.summary" class="summary" :title="item.summary">{{ item.summary }}</p>
        </div>
        <div class="actions">
          <button v-if="item.openStatus === 'DRAFT'" class="primary" :disabled="state.busy" @click="submit(item)">
            提交审核
          </button>
          <NuxtLink v-if="item.openStatus !== 'PENDING'" :to="`/share/upload?pageId=${item.id}`">{{
            item.openStatus === 'DRAFT' ? '覆盖草稿' : '上传新版'
          }}</NuxtLink>
          <span v-else class="muted">等待审核</span>
          <button v-if="item.live" :disabled="state.busy" @click="confirm(item, false)">下架</button>
          <button
            class="danger icon-only"
            :aria-label="`删除${item.title}`"
            title="删除作品"
            :disabled="state.busy"
            @click="confirm(item, true)"
          >
            <StudioIcon name="trash" />
          </button>
        </div>
      </article>
    </template>
  </StudioPanel>
</template>
