import { api, type Me, type Slice } from '~/pages/share/api'

export interface StudioAction {
  title: string
  message: string
  label: string
  danger?: boolean
  run: () => Promise<void>
}

// Filter the full collection, not only the first server page.
export async function studioPages<T>(endpoint: string, signal: AbortSignal) {
  const result: T[] = []
  const join = endpoint.includes('?') ? '&' : '?'
  for (let page = 1; !signal.aborted; page++) {
    const data = await api<Slice<T>>(`${endpoint}${join}page=${page}&size=20`, { signal })
    result.push(...data.items)
    if (!data.items.length || result.length >= data.total) break
  }
  return result
}

export function useStudio(admin: boolean, fetchItems: (signal: AbortSignal) => Promise<void>) {
  const me = ref<Me | null>(null)
  const loading = ref(true)
  const busy = ref(false)
  const error = ref('')
  const notice = ref('')
  const failed = ref(false)
  const action = shallowRef<StudioAction>()
  const life = new AbortController()
  const { signal } = life
  let timer: ReturnType<typeof setTimeout>
  onBeforeUnmount(() => {
    life.abort()
    clearTimeout(timer)
  })

  function cancel() {
    if (!busy.value) action.value = undefined
  }
  async function load(refreshStorage = true) {
    loading.value = true
    failed.value = false
    error.value = ''
    try {
      await fetchItems(signal)
      if (refreshStorage && !admin && me.value) me.value = await api<Me>('/api/auth/me', { signal })
    } catch (err) {
      if (signal.aborted) return
      failed.value = true
      error.value = err instanceof Error ? err.message : '加载失败，请重试'
    } finally {
      loading.value = false
    }
  }
  async function account(user: Me | null) {
    if (!user) return navigateTo('/share/login')
    if (admin && user.role !== 'ADMIN') return navigateTo('/share/mine')
    me.value = user
    await load(false)
  }
  async function execute(task: () => Promise<unknown>, message = '', refresh = true) {
    if (busy.value || loading.value) return
    busy.value = true
    notice.value = error.value = ''
    try {
      await task()
      if (signal.aborted) return
      action.value = undefined
      if (refresh) await load()
      if (message && !error.value) {
        notice.value = message
        clearTimeout(timer)
        timer = setTimeout(() => {
          notice.value = ''
        }, 4000)
      }
    } catch (err) {
      action.value = undefined
      if (!signal.aborted) error.value = err instanceof Error ? err.message : '操作失败，请重试'
    } finally {
      busy.value = false
    }
  }
  return reactive({ me, loading, busy, notice, error, failed, action, account, load: () => load(), execute, cancel })
}
export type StudioState = ReturnType<typeof useStudio>
