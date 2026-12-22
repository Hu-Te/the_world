<script setup lang="ts">
import { api, type Slice } from '~/pages/share/api'
import { sealPassword } from '~/utils/sealPassword'

const props = defineProps<{ query: string; status: string; refresh: number; currentId: number }>()
const emit = defineEmits<{ loading: [value: boolean]; changed: [] }>()
const statuses = { ACTIVE: '正常', PENDING: '待开通', BANNED: '已停用' }
type User = {
  id: number
  email: string
  role: 'ADMIN' | 'USER'
  status: keyof typeof statuses
  usedBytes: number
  quotaBytes: number
  createdAt: number
}
const operations = {
  'reset-password': ['重置密码', '重置后，原密码立即失效，所有设备都需要用新密码登录。', '密码已重置'],
  quota: ['调整配额', '新配额不能低于已用空间。', '配额已更新'],
  'revoke-sessions': ['强制下线', '所有设备将退出登录。用户仍可使用原密码重新登录。', '用户已下线'],
  ban: ['停用账号', '用户将退出登录，公开作品会下架并保留文件。恢复账号后需重新提交审核。', '账号已停用'],
  unban: ['恢复账号', '用户可以重新登录。之前下架的作品不会自动公开。', '账号已恢复'],
  approve: ['开通账号', '开通后，用户可以登录并上传作品。', '账号已开通'],
} as const
type Operation = keyof typeof operations
const size = 10
const page = ref(1)
const total = ref(0)
const pages = computed(() => Math.max(1, Math.ceil(total.value / size)))
const rows = ref<User[]>([])
const loading = ref(true)
const failure = ref('')
const notice = ref('')
const reload = ref(0)
const date = new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
const mb = 1024 * 1024
const amount = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 })
let timer: ReturnType<typeof setTimeout>
onBeforeUnmount(() => clearTimeout(timer))

watch([() => props.query, () => props.status], () => (page.value = 1))
watch(
  [() => props.query.trim(), () => props.status, page, () => props.refresh, reload],
  ([q, status, index], previous, cleanup) => {
    const controller = new AbortController()
    const { signal } = controller
    loading.value = true
    emit('loading', true)
    failure.value = ''
    const delay = previous.length && q !== previous[0] ? 260 : 0
    const debounce = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ q, status, page: String(index), size: String(size) })
        const data = await api<Slice<User>>(`/api/admin/users?${params}`, { signal, cache: 'no-store' })
        if (signal.aborted) return
        rows.value = data.items
        total.value = data.total
        if (page.value > pages.value) page.value = pages.value
      } catch (err) {
        if (!signal.aborted) failure.value = err instanceof Error ? err.message : '用户列表加载失败'
      } finally {
        if (!signal.aborted) {
          loading.value = false
          emit('loading', false)
        }
      }
    }, delay)
    cleanup(() => {
      clearTimeout(debounce)
      controller.abort()
    })
  },
  { immediate: true },
)

const modal = ref<HTMLDialogElement>()
const target = shallowRef<User>()
const action = ref<Operation>('reset-password')
const copy = computed(() => operations[action.value])
const password = ref('')
const repeat = ref('')
const quota = ref(0)
const busy = ref(false)
const error = ref('')

async function open(user: User, op: Operation) {
  target.value = user
  action.value = op
  quota.value = Math.ceil(user.quotaBytes / mb)
  error.value = notice.value = ''
  await nextTick()
  modal.value?.showModal()
}
function clear() {
  password.value = repeat.value = error.value = ''
  target.value = undefined
}
async function submit() {
  const user = target.value
  if (!user || busy.value) return
  busy.value = true
  error.value = ''
  try {
    let body: string | undefined
    if (action.value === 'reset-password') {
      if (password.value !== repeat.value) throw new Error('两次输入的密码不一致')
      if (!password.value.trim() || new TextEncoder().encode(password.value).length > 72)
        throw new Error('密码不能为空且不能超过 72 个 UTF-8 字节')
      body = JSON.stringify({ password: await sealPassword(password.value) })
    } else if (action.value === 'quota') {
      body = JSON.stringify({ quotaMb: quota.value })
    }
    await api(`/api/admin/users/${user.id}/${action.value}`, { method: 'POST', body })
    modal.value?.close()
    clear()
    notice.value = copy.value[2]
    clearTimeout(timer)
    timer = setTimeout(() => (notice.value = ''), 3600)
    if (action.value === 'approve' || action.value === 'ban') emit('changed')
    reload.value++
  } catch (err) {
    error.value = err instanceof Error ? err.message : '操作失败，请重试'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section aria-label="用户管理" class="directory" :aria-busy="loading">
    <p v-if="failure" class="feedback error" role="alert">{{ failure }} <button @click="reload++">重试</button></p>
    <div v-else-if="loading && !rows.length" class="studio-empty" role="status">正在加载用户…</div>
    <div v-else-if="!rows.length" class="studio-empty">没有符合条件的用户</div>
    <template v-else>
      <div class="roster" :class="{ syncing: loading }">
        <div class="line labels" aria-hidden="true">
          <span>用户 / 注册时间</span><span>账号状态</span><span>存储空间</span><span>操作</span>
        </div>
        <div v-for="user in rows" :key="user.id" class="line" role="group" :aria-label="user.email">
          <div class="person">
            <span class="avatar" aria-hidden="true">{{ user.email[0]?.toUpperCase() }}</span>
            <div>
              <strong :title="user.email">{{ user.email }}</strong>
              <small>{{ user.role === 'ADMIN' ? '管理员' : '普通用户' }} · {{ date.format(user.createdAt) }}</small>
            </div>
          </div>
          <span class="account-status" :class="user.status">{{ statuses[user.status] }}</span>
          <div class="usage">
            <progress :max="user.quotaBytes || 1" :value="user.usedBytes" aria-label="已用配额" />
            <small>{{ amount.format(user.usedBytes / mb) }} / {{ amount.format(user.quotaBytes / mb) }} MB</small>
          </div>
          <div class="actions">
            <small v-if="user.role === 'ADMIN'">{{ user.id === currentId ? '当前账号' : '管理员只读' }}</small>
            <button
              v-else-if="user.status === 'PENDING'"
              class="primary"
              :disabled="loading"
              @click="open(user, 'approve')"
            >
              开通账号
            </button>
            <button
              v-else-if="user.status === 'BANNED'"
              class="primary"
              :disabled="loading"
              @click="open(user, 'unban')"
            >
              恢复账号
            </button>
            <template v-else>
              <button class="primary" :disabled="loading" @click="open(user, 'reset-password')">重置密码</button>
              <button :disabled="loading" @click="open(user, 'quota')">调整配额</button>
              <button :disabled="loading" @click="open(user, 'revoke-sessions')">强制下线</button>
              <button class="danger" :disabled="loading" @click="open(user, 'ban')">停用</button>
            </template>
          </div>
        </div>
      </div>
      <div class="pager actions">
        <span role="status">{{ loading ? '正在更新…' : `共 ${total} 位用户` }}</span>
        <button :disabled="page <= 1 || loading" @click="page--">上一页</button>
        {{ page }} / {{ pages }}
        <button :disabled="page >= pages || loading" @click="page++">下一页</button>
      </div>
    </template>
    <div v-if="notice" class="feedback success" role="status"><StudioIcon name="check" />{{ notice }}</div>
    <dialog ref="modal" aria-labelledby="user-action-title" @cancel="busy && $event.preventDefault()" @close="clear">
      <form v-if="target" @submit.prevent="submit">
        <h2 id="user-action-title">{{ copy[0] }}</h2>
        <strong>{{ target.email }}</strong>
        <p>{{ copy[1] }}</p>
        <template v-if="action === 'reset-password'">
          <label
            >新密码
            <input
              v-model="password"
              autofocus
              required
              type="password"
              autocomplete="new-password"
              minlength="8"
              maxlength="72"
              placeholder="至少 8 位，最多 72 字节"
            />
          </label>
          <label
            >确认新密码
            <input v-model="repeat" required type="password" autocomplete="new-password" minlength="8" maxlength="72" />
          </label>
        </template>
        <label v-else-if="action === 'quota'"
          >存储配额（MB）
          <input
            v-model.number="quota"
            autofocus
            required
            type="number"
            :min="Math.max(1, Math.ceil(target.usedBytes / mb))"
            max="10240"
            step="1"
          />
          <small>已用 {{ amount.format(target.usedBytes / mb) }} MB · 上限 10240 MB</small>
        </label>
        <div v-if="error" class="feedback error" role="alert">{{ error }}</div>
        <div class="actions">
          <button type="button" :disabled="busy" @click="modal?.close()">取消</button>
          <button type="submit" :class="action === 'ban' ? 'destructive' : 'primary'" :disabled="busy">
            {{ busy ? '处理中…' : `确认${copy[0]}` }}
          </button>
        </div>
      </form>
    </dialog>
  </section>
</template>

<style scoped>
.directory {
  font-size: 14px;
  font-variant-numeric: tabular-nums;
}
.roster {
  border: 1px solid var(--line);
  border-radius: 16px;
  background: var(--panel);
  overflow: hidden;
}
.syncing {
  opacity: 0.68;
}
.line {
  display: grid;
  grid-template-columns: minmax(180px, 1fr) 10% 18% 360px;
  align-items: center;
  gap: 14px;
  padding: 18px 22px;
}
.line + .line {
  border-top: 1px solid var(--line);
}
.line:hover {
  background: #a2adff08;
}
.labels {
  background: #a2adff09;
  color: #b5c4df;
  padding-block: 13px;
}
.person,
.usage {
  display: flex;
  gap: 12px;
  align-items: center;
  min-width: 0;
}
.person > div {
  min-width: 0;
}
.person strong {
  display: block;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  font-size: 15px;
  margin-bottom: 3px;
}
.usage {
  flex-direction: column;
  align-items: start;
  gap: 7px;
}
.usage progress {
  width: min(100%, 150px);
}
.directory small {
  color: var(--muted);
  font-size: 13px;
}
.account-status {
  color: #83e7c8;
  white-space: nowrap;
}
.account-status::before {
  content: '';
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  margin: 0 8px 2px 0;
  background: currentColor;
}
.PENDING {
  color: #ffdb94;
}
.BANNED,
.directory .actions .danger {
  color: #ffadb8;
}
.directory .line .actions button {
  padding-inline: 10px;
}
.pager {
  margin-top: 18px;
  color: var(--muted);
}
.pager span {
  margin-right: auto;
}
.pager button:disabled {
  cursor: default;
  opacity: 0.45;
}
.directory dialog form {
  margin: 0;
  background: none;
  border: none;
  padding: 24px;
  overflow-wrap: anywhere;
}
.directory h2 {
  font-size: 21px;
  margin: 0 0 6px;
}
.directory dialog strong {
  color: var(--accent);
}
.directory dialog .actions {
  margin-top: 22px;
}
@media (max-width: 960px) {
  .labels {
    display: none;
  }
  .line {
    grid-template-columns: minmax(0, 1fr) auto;
    padding: 16px;
  }
  .usage,
  .line .actions {
    grid-column: 1 / -1;
  }
  .usage {
    flex-direction: row;
    align-items: center;
  }
  .usage progress {
    flex: 1;
  }
  .directory .line .actions button {
    flex: 1 1 auto;
    padding-inline: 6px;
  }
}
@media (max-width: 375px) {
  .directory .line .actions button {
    flex-basis: 45%;
  }
}
</style>
