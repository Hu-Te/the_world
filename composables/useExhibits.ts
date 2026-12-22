import { api, type PublicPage } from '~/pages/share/api'
import {
  describeExhibit,
  featuredPages,
  galleryEditions,
  inspectHtml,
  SAMPLE_BYTES,
  type Exhibit,
  type HtmlProfile,
} from '~/utils/exhibits'

const profiles = new Map<string, { version: number; data: HtmlProfile }>()

export async function readProfile(page: Pick<PublicPage, 'slug' | 'updatedAt'>, signal: AbortSignal) {
  const cached = profiles.get(page.slug)
  if (cached && cached.version === page.updatedAt) return cached.data
  const url = `/p/${encodeURIComponent(page.slug)}/?v=${page.updatedAt}`
  const response = await fetch(url, {
    signal,
    credentials: 'omit',
    redirect: 'error',
    headers: { Range: `bytes=0-${SAMPLE_BYTES - 1}` },
  })
  if (!response.ok || !response.body) return
  // Some static servers ignore Range. Stop reading as soon as the sample is full.
  const reader = response.body.getReader()
  const sample = new Uint8Array(SAMPLE_BYTES)
  let size = 0
  try {
    while (size < sample.length) {
      const { value, done } = await reader.read()
      if (done) break
      const part = value.subarray(0, sample.length - size)
      sample.set(part, size)
      size += part.length
    }
  } finally {
    void reader.cancel().catch(() => {})
  }
  const data = inspectHtml(new TextDecoder().decode(sample.subarray(0, size)))
  if (page.updatedAt) profiles.set(page.slug, { version: page.updatedAt, data })
  return data
}

async function buildGallery(pages: PublicPage[], controller: AbortController) {
  const published = featuredPages(pages)
  const result: Exhibit[] = []
  let cursor = 0
  const timer = setTimeout(() => controller.abort(), 1800)
  async function worker() {
    while (cursor < published.length) {
      const i = cursor++
      const page = published[i]
      const profile = await readProfile(page, controller.signal).catch(() => undefined)
      result[i] = describeExhibit(page, profile)
    }
  }
  try {
    await Promise.all(Array.from({ length: Math.min(4, published.length) }, worker))
    return galleryEditions(result)
  } finally {
    clearTimeout(timer)
  }
}

export function useExhibits() {
  const route = useRoute()
  const router = useRouter()
  const items = shallowRef<Exhibit[]>([])
  const loading = ref(true)
  const error = ref(false)
  const requested = computed(() => route.query.work ?? route.query.orbit)
  const index = computed(() => items.value.findIndex((item) => item.slug === requested.value))
  const current = computed(() => items.value[Math.max(index.value, 0)])
  const detail = computed(() => !!current.value && current.value.slug === route.query.work)
  let pending: AbortController | undefined

  async function load() {
    if (pending) return
    const controller = new AbortController()
    pending = controller
    const timer = setTimeout(() => controller.abort(), 10000)
    loading.value = true
    error.value = false
    try {
      const pages = await api<PublicPage[]>('/api/pages/featured?limit=12', {
        signal: controller.signal,
        cache: 'no-store',
      })
      clearTimeout(timer)
      items.value = await buildGallery(pages, controller)
    } catch {
      items.value = []
      error.value = true
    } finally {
      clearTimeout(timer)
      pending = undefined
      loading.value = false
    }
  }
  function preview(slug: string) {
    void router.replace({ query: { orbit: slug } })
  }
  function step(direction: number) {
    const count = items.value.length
    if (count < 2 || !current.value) return
    preview(items.value[(Math.max(0, index.value) + direction + count) % count].slug)
  }
  function openWork(target = current.value) {
    if (target && items.value.includes(target)) void router.push({ query: { work: target.slug } })
  }
  onMounted(load)
  onBeforeUnmount(() => pending?.abort())
  return { current, items, index, detail, preview, step, openWork, loading, error, load }
}
