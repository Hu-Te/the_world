<script setup lang="ts">
import { api, type Applicant, type LivePage, type PreviewTicket, type ReviewPage } from './api'
import { studioPages, useStudio } from '~/composables/useStudio'

const pending = ref<ReviewPage[]>([])
const accounts = ref<Applicant[]>([])
const live = ref<LivePage[]>([])
const featured = computed(() => live.value.filter((item) => item.featured))
const tab = ref('pending')
const userSearch = ref('')
const userStatus = ref('')
const userRefresh = ref(0)
const usersLoading = ref(false)
let first = true
const state = useStudio(true, async (signal) => {
  const [queue, apps, published] = await Promise.all([
    studioPages<ReviewPage>('/api/admin/pages?status=PENDING', signal),
    api<Applicant[]>('/api/admin/applications', { signal }),
    studioPages<LivePage>('/api/admin/pages/live', signal),
  ])
  pending.value = queue
  accounts.value = apps
  live.value = published
  if (first && tab.value !== 'users') tab.value = queue.length ? 'pending' : apps.length ? 'accounts' : 'live'
  first = false
})
const tabs = computed(() => [
  { key: 'pending', label: '待审核', count: pending.value.length },
  { key: 'accounts', label: '账号申请', count: accounts.value.length },
  { key: 'users', label: '用户管理' },
  { key: 'live', label: '已公开', count: live.value.length },
  { key: 'featured', label: '优秀作品', count: featured.value.length },
])
const rows = computed<(ReviewPage | LivePage | Applicant)[]>(() => {
  if (tab.value === 'pending') return pending.value
  if (tab.value === 'accounts') return accounts.value
  return tab.value === 'featured' ? featured.value : live.value
})
const empty: Record<string, string> = {
  pending: '没有待审核作品',
  accounts: '没有待开通的账号',
  live: '暂无公开作品',
  featured: '暂无优秀作品',
}
const preview = ref<HTMLDialogElement>()
const selected = shallowRef<{ item: ReviewPage; ticket: PreviewTicket }>()
const date = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: 'short', day: 'numeric' })
function open(item: ReviewPage) {
  return state.execute(
    async () => {
      const ticket = await api<PreviewTicket>(`/api/admin/pages/${item.pageId}/preview-token`)
      selected.value = { item, ticket }
      await nextTick()
      preview.value?.showModal()
    },
    '',
    false,
  )
}
function approveAccount(item: Applicant) {
  state.action = {
    title: '开通账号？',
    message: `开通后，${item.email} 可以登录并上传作品。`,
    label: '确认开通',
    run: () => state.execute(() => api(`/api/admin/users/${item.id}/approve`, { method: 'POST' }), '账号已开通'),
  }
}
function decide(item: ReviewPage, approve: boolean) {
  preview.value?.close()
  state.action = {
    title: approve ? '通过审核？' : '驳回作品？',
    message: `《${item.title}》${approve ? '将出现在公开目录，标为优秀后才会进入主站。' : '将退回给上传者。'}`,
    danger: !approve,
    label: approve ? '通过并公开' : '确认驳回',
    run: () =>
      state.execute(
        () =>
          api(`/api/admin/pages/${item.pageId}/${approve ? 'approve' : 'reject'}`, {
            method: 'POST',
            body: approve ? undefined : JSON.stringify({ reason: '未通过' }),
          }),
        approve ? '作品已公开' : '已驳回作品',
      ),
  }
}
function feature(item: LivePage) {
  return state.execute(
    () =>
      api(`/api/admin/pages/${item.pageId}/feature`, {
        method: 'POST',
        body: JSON.stringify({ featured: !item.featured }),
      }),
    item.featured ? '已取消优秀' : '已标为优秀',
  )
}
</script>

<template>
  <StudioPanel v-model="tab" :state="state" admin :tabs="tabs" :rows="rows" :empty="empty[tab]">
    <template #description>
      <p v-if="!state.failed" class="queue-info">
        <template v-if="state.loading">正在同步…</template>
        <template v-else-if="pending.length || accounts.length"
          >{{ pending.length }} 件作品待审核 · {{ accounts.length }} 个账号待开通</template
        >
        <template v-else>待办已清空 · {{ live.length }} 件作品已公开</template>
      </p>
    </template>
    <template v-if="tab === 'users'" #utilities>
      <div class="utilities user-tools">
        <select v-model="userStatus" aria-label="用户状态">
          <option value="">全部状态</option>
          <option value="ACTIVE">正常</option>
          <option value="PENDING">待开通</option>
          <option value="BANNED">已停用</option>
        </select>
        <label class="search-box">
          <StudioIcon name="search" />
          <input v-model="userSearch" type="search" maxlength="190" placeholder="搜索邮箱" aria-label="搜索邮箱" />
        </label>
        <button class="refresh" aria-label="刷新用户" title="刷新用户" :disabled="usersLoading" @click="userRefresh++">
          <StudioIcon name="refresh" />
        </button>
      </div>
    </template>
    <template v-if="tab === 'users'" #panel>
      <StudioUsers
        v-if="state.me"
        :query="userSearch"
        :status="userStatus"
        :refresh="userRefresh"
        :current-id="state.me.id"
        @loading="usersLoading = $event"
        @changed="state.load"
      />
    </template>
    <template #default="{ items, aliases, alias }">
      <article v-for="item in items" :key="'email' in item ? item.id : item.pageId">
        <template v-if="'email' in item">
          <span class="avatar">{{ item.email[0]?.toUpperCase() }}</span>
          <div class="card-info">
            <h2>{{ item.email }}</h2>
            <p>申请于 {{ date.format(item.createdAt) }}</p>
          </div>
          <div class="actions">
            <button class="primary" :disabled="state.busy" @click="approveAccount(item)">开通账号</button>
          </div>
        </template>
        <template v-else>
          <div class="cover">
            <StudioCover :item="item" :published="'featured' in item" @title="alias(item.slug, $event)" />
            <a
              v-if="'featured' in item"
              :href="`/p/${item.slug}/`"
              target="_blank"
              rel="noreferrer"
              :aria-label="`打开${item.title}`"
              ><StudioIcon name="arrow"
            /></a>
            <button v-else :aria-label="`预览${item.title}`" :disabled="state.busy" @click="open(item)">
              <StudioIcon name="play" />
            </button>
          </div>
          <div class="badges">
            <span v-if="!('featured' in item)" class="badge PENDING">待审核</span>
            <span v-else-if="item.featured" class="badge featured"><StudioIcon name="star" />优秀</span>
            <span v-else class="badge live">已公开</span>
          </div>
          <div class="card-info">
            <h2 :title="item.title">{{ aliases[item.slug] || item.title }}</h2>
            <a v-if="'featured' in item" :href="`/p/${item.slug}/`" target="_blank" rel="noreferrer"
              >/p/{{ item.slug }}/ <StudioIcon name="arrow"
            /></a>
            <template v-else>
              <p :title="item.slug">{{ item.slug }} · v{{ item.version }}</p>
              <p class="scan">
                扫描：{{ item.scanLevel }} · {{ Math.ceil(item.bytes / 1024) }} KB · {{ date.format(item.updatedAt) }}
              </p>
              <p v-if="item.summary" class="summary" :title="item.summary">{{ item.summary }}</p>
            </template>
          </div>
          <div v-if="'featured' in item" class="actions">
            <a :href="`/p/${item.slug}/`" target="_blank" rel="noreferrer"><StudioIcon name="play" />查看作品</a>
            <button :class="{ gold: item.featured }" :disabled="state.busy" @click="feature(item)">
              <StudioIcon name="star" />{{ item.featured ? '取消优秀' : '标为优秀' }}
            </button>
          </div>
          <div v-else class="actions">
            <button :disabled="state.busy" @click="open(item)">预览</button>
            <button class="primary" :disabled="state.busy" @click="decide(item, true)">通过</button>
            <button class="danger" :disabled="state.busy" @click="decide(item, false)">驳回</button>
          </div>
        </template>
      </article>
    </template>
    <template #overlay>
      <dialog
        ref="preview"
        class="preview-modal"
        aria-label="作品审核预览"
        @close="selected = undefined"
        @keydown.esc.prevent="preview?.close()"
        @click.self="preview?.close()"
      >
        <div v-if="selected">
          <div class="actions">
            <strong>{{ selected.item.title }} · v{{ selected.ticket.version }}</strong>
            <a v-if="selected.ticket.previewable" :href="selected.ticket.url" target="_blank" rel="noreferrer"
              >新标签打开 <StudioIcon name="arrow"
            /></a>
            <button aria-label="关闭预览" @click="preview?.close()"><StudioIcon name="close" /></button>
          </div>
          <iframe
            v-if="selected.ticket.previewable"
            :src="selected.ticket.url"
            :title="selected.item.title"
            referrerpolicy="no-referrer"
            sandbox="allow-scripts allow-forms allow-popups allow-modals allow-downloads"
          />
          <p v-else>
            该作品不支持在线预览。<a :href="`/api/admin/pages/${selected.item.pageId}/bundle`">下载到本地查看</a>
          </p>
          <div class="actions">
            <button class="danger" @click="decide(selected.item, false)">驳回</button>
            <button class="primary" @click="decide(selected.item, true)">通过审核</button>
          </div>
        </div>
      </dialog>
    </template>
  </StudioPanel>
</template>

<style scoped>
.user-tools select {
  height: 38px;
  padding: 0 10px;
  font: inherit;
  font-size: 14px;
  color: #dce5ff;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: #0b1026;
}
.user-tools .search-box {
  min-width: 0;
}
@media (max-width: 680px) {
  .user-tools select {
    height: 42px;
  }
}
</style>
