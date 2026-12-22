<script setup lang="ts">
import loader from '~/spa-loading-template.html?raw'
import { CREATOR } from '~/data/portfolio'
import { sealPassword } from '~/utils/sealPassword'
import { createProceduralScore } from '~/utils/web3d/proceduralScore'
import type { createGalleryStage } from '~/utils/web3d/winterStage'
import { useExhibits } from '~/composables/useExhibits'
import { gallerySlots, type Exhibit } from '~/utils/exhibits'

const { current, items, index, detail, preview, step, openWork, loading, error, load } = useExhibits()
const number = (value: number) => String(value).padStart(2, '0')
const multiple = computed(() => items.value.length > 1)
const solo = ref(false)
const narrow = ref(false)
const phone = ref(false)
const panoramic = computed(() => multiple.value && !solo.value)
const lineup = computed(() => {
  if (!panoramic.value) return []
  if (phone.value && current.value) return [{ work: current.value, x: 0.5 }]
  return gallerySlots(items.value, index.value, narrow.value)
})
const anchors = ref<Record<string, number>>({})
function place(next: Record<string, number>) {
  const prev = anchors.value
  if (Object.keys(next).some((slug) => Math.abs((prev[slug] ?? -1) - next[slug]) > 0.004)) anchors.value = next
}
const opening = ref('')
const gallery = ref<HTMLElement>()
const canvas = ref<HTMLCanvasElement>()
const dialog = ref<HTMLDialogElement>()
const panel = ref<'about' | 'account' | 'index' | null>(null)
const ready = ref(false)
const quiet = ref(false)
const entering = ref(false)
const failed = ref(false)
const full = ref(false)
const expanded = ref(false)
const sound = ref(false)
const session = ref<{ email: string; role: string } | null>(null)
const accountMode = ref<'login' | 'apply'>('login')
const authEmail = ref('')
const authPassword = ref('')
const authError = ref('')
const authSent = ref(false)
const life = new AbortController()
let stage: ReturnType<typeof createGalleryStage> | undefined
let score: ReturnType<typeof createProceduralScore>

useHead(() => ({ title: `${current.value?.title || '互动作品展厅'} · HUTE` }))
watch([current, lineup], ([next, slots], [previous, oldSlots]) => {
  if (!detail.value && !!slots.length === !!oldSlots.length) stage?.switchTo(next, slots)
  if (previous !== next) entering.value = quiet.value = false
})

// Loading a shared work URL never starts the preview renderer.
watch(
  canvas,
  async (element, _, cleanup) => {
    if (!element) return
    let cancelled = false
    cleanup(() => {
      cancelled = true
      stage?.dispose()
      stage = undefined
    })
    ready.value = failed.value = false
    try {
      const { createGalleryStage } = await import('~/utils/web3d/winterStage')
      if (cancelled) return
      stage = createGalleryStage(element, current.value, enter, openWork, lineup.value, false, place)
      stage.pause(!!panel.value)
    } catch (error) {
      if (cancelled) return
      console.warn('3D 预览不可用', error)
      failed.value = true
    }
    if (!cancelled) ready.value = true
  },
  { flush: 'post' },
)

function choose(slug: string) {
  close()
  if (slug === current.value?.slug) enter()
  else preview(slug)
}
function enter(target?: Exhibit) {
  if (entering.value || detail.value || !ready.value) return
  if (!current.value) {
    if (sound.value) score?.sweep(0.4)
    stage?.enter()
    return
  }
  entering.value = true
  opening.value = target?.slug ?? current.value.slug
  if (sound.value) score?.sweep(0.75)
  if (stage) stage.enter(target)
  else openWork(target)
}
function exit() {
  if (current.value) preview(current.value.slug)
}
function show(view: NonNullable<typeof panel.value>) {
  panel.value = view
  stage?.pause(true)
  dialog.value?.showModal()
}
function close() {
  dialog.value?.close()
  panel.value = null
  authPassword.value = ''
  stage?.pause(false)
}
function syncAudio() {
  if (sound.value && !detail.value && !document.hidden) score?.resume()
  else score?.suspend()
}
function toggleSound() {
  score ??= createProceduralScore()
  if (!score) return
  sound.value = !sound.value
  syncAudio()
}
async function fullscreen() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await gallery.value?.requestFullscreen()
}
watch(detail, () => {
  entering.value = quiet.value = false
  if (panel.value) close()
  syncAudio()
})

async function postAuth(path: string) {
  const response = await fetch(path, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: authEmail.value, password: await sealPassword(authPassword.value) }),
  })
  const payload = (await response.json()) as { code: number; message: string; data: { email: string; role: string } }
  if (payload.code !== 0) throw new Error(payload.message || '请求失败')
  return payload.data
}
function switchMode(mode: 'login' | 'apply') {
  accountMode.value = mode
  authSent.value = false
  authError.value = ''
}
function onAccount() {
  if (!session.value) {
    authError.value = ''
    authSent.value = false
    show('account')
    return
  }
  void navigateTo(session.value.role === 'ADMIN' ? '/share/review' : '/share/mine')
}
async function logout() {
  await fetch('/api/auth/logout', { method: 'POST', credentials: 'include' })
  session.value = null
}
async function submitAccount() {
  authError.value = ''
  try {
    if (accountMode.value === 'apply') {
      await postAuth('/api/auth/apply')
      authSent.value = true
      return
    }
    session.value = await postAuth('/api/auth/login')
    close()
    onAccount()
  } catch (err) {
    authError.value = err instanceof Error ? err.message : '请求失败'
  }
}

onMounted(() => {
  const { signal } = life
  const portrait = matchMedia('(max-aspect-ratio: 94/100), (max-width: 740px)')
  const single = matchMedia('(max-aspect-ratio: 2/3)')
  phone.value = single.matches
  single.addEventListener('change', () => (phone.value = single.matches), { signal })
  narrow.value = portrait.matches
  portrait.addEventListener('change', () => (narrow.value = portrait.matches), { signal })
  fetch('/api/auth/me', { credentials: 'include', signal })
    .then((res) => res.json())
    .then((body) => {
      if (body?.code === 0 && body.data?.role) session.value = body.data
    })
    .catch(() => {})
  expanded.value = document.fullscreenEnabled
  window.addEventListener(
    'keydown',
    (e) => {
      if (panel.value || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
      if (e.key === 'Escape') {
        if (detail.value) exit()
        else if (quiet.value) quiet.value = false
        else stage?.reset()
      }
      if (detail.value || entering.value) return
      if (e.key === 'ArrowLeft') step(-1)
      if (e.key === 'ArrowRight') step(1)
      if (e.key.toLowerCase() === 'h') quiet.value = !quiet.value
      if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement))
        enter()
    },
    { signal },
  )
  document.addEventListener('fullscreenchange', () => (full.value = !!document.fullscreenElement), { signal })
  document.addEventListener('visibilitychange', syncAudio, { signal })
})
onBeforeUnmount(() => {
  life.abort()
  score?.dispose()
})
</script>

<template>
  <main
    ref="gallery"
    :class="{ ready: ready || (!current && !loading), quiet, entering, detail, multiple, panoramic }"
    :style="{ '--gold': current?.accent ?? '#adeaff' }"
    :data-theme="current?.theme ?? 'nebula'"
  >
    <template v-if="detail && current">
      <iframe :key="current.slug" class="exhibit" :src="current.href" :title="current.name" />
      <button class="back" @click="exit">←　返回展厅</button>
    </template>
    <template v-else>
      <canvas
        v-if="!loading"
        :key="panoramic ? 'panorama' : 'solo'"
        ref="canvas"
        :aria-label="
          panoramic
            ? '全景展厅，点击任意模型进入作品'
            : current
              ? `${current.name}，拖动环绕，点击进入作品`
              : '互动星系，拖动环绕，点击引爆星核'
        "
      />
      <!-- Compiled from the same local template used before hydration. -->
      <!-- eslint-disable-next-line vue/no-v-html -->
      <div v-if="loading || (current && !ready)" v-html="loader" />
      <div class="shade" />
      <header>
        <button class="brand" aria-label="HUTE · 重置视角" @click="stage?.reset()">
          <svg viewBox="0 0 50 34" fill="currentColor">
            <path d="M11 1h10L10 33H0zM26 1h9l-4 11H18l-3 9h13l-4 12h-9zM40 1h10L39 33H29z" /></svg
          >HUTE
        </button>
        <button class="index" @click="show('index')">
          <svg viewBox="0 0 24 24"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" /></svg>
          作品索引<sup v-if="items.length">{{ number(items.length) }}</sup>
        </button>
        <button class="about" @click="show('about')">关于我</button>
        <div class="tools">
          <button :aria-pressed="sound" :aria-label="sound ? '关闭声音' : '开启声音'" @click="toggleSound">
            <span class="wave"><i v-for="n in 7" :key="n" :style="{ '--n': n }" /></span>
            <span class="status">SOUND {{ sound ? 'ON' : 'OFF' }}</span>
          </button>
          <button title="隐藏界面 (H)" aria-label="隐藏界面" @click="quiet = true">
            <svg viewBox="0 0 24 24">
              <path d="M2 12Q12 -2 22 12Q12 26 2 12Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
          </button>
          <button v-if="expanded" :aria-label="full ? '退出全屏' : '全屏'" @click="fullscreen">
            <svg viewBox="0 0 24 24">
              <path :d="full ? 'M9 2v7H2M15 2v7h7M9 22v-7H2M15 22v-7h7' : 'M9 3H3v6M15 3h6v6M3 15v6h6M21 15v6h-6'" />
            </svg>
          </button>
          <button class="account" @click="onAccount">
            {{ session ? (session.role === 'ADMIN' ? '管理中心' : '个人中心') : '登录' }}
          </button>
          <button v-if="session" @click="logout">退出</button>
        </div>
      </header>
      <GalleryLineup
        v-if="panoramic && current"
        :slots="lineup"
        :selected="current.slug"
        :opening="entering ? opening : ''"
        :anchors="anchors"
        @open="enter"
        @hover="stage?.hover($event)"
      />
      <section v-else-if="current" :key="current.slug" aria-live="polite">
        <div class="eyebrow">
          <svg viewBox="0 0 32 32" fill="currentColor">
            <path d="M16 0l2.2 13.8L32 16l-13.8 2.2L16 32l-2.2-13.8L0 16l13.8-2.2Z" />
          </svg>
          {{ current.label }}
        </div>
        <h1 :class="{ long: current.title.length > 5 }" :title="current.title">{{ current.title }}</h1>
        <p v-if="current.subtitle" :title="current.subtitle">{{ current.subtitle }}</p>
        <button class="open" :disabled="entering" @click="enter()">
          {{ current.action }}
          <svg viewBox="0 0 24 24"><path d="M2 12h19m-7-7 7 7-7 7" /></svg>
        </button>
      </section>
      <section v-else-if="!loading" class="empty" role="status">
        <div class="eyebrow">
          <svg viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="6" />
            <ellipse cx="12" cy="12" rx="11" ry="3" transform="rotate(-32 12 12)" />
          </svg>
          HUTE INTERACTIVE GALLERY
        </div>
        <h1 :class="{ long: error }">{{ error ? '作品暂时无法加载' : '静候新作' }}</h1>
        <p v-if="!error">{{ session ? '暂无作品展出，标为优秀后即可在此展示。' : '展厅正在布展，欢迎稍后再来。' }}</p>
        <button v-if="error" class="open" @click="load">重新加载</button>
        <button v-else-if="session" class="open" @click="navigateTo('/share/upload')">
          上传 HTML 作品 <svg viewBox="0 0 24 24"><path d="M12 16V3m-6 6 6-6 6 6M3 15v6h18v-6" /></svg>
        </button>
        <button v-else-if="failed" class="open" @click="show('about')">关于我</button>
        <button v-else class="open" :disabled="!ready" @click="enter()">
          引爆星核
          <svg viewBox="0 0 24 24"><path d="M10 4Q10 13 2 13Q10 13 10 22Q10 13 18 13Q10 13 10 4ZM19 2v6m-3-3h6" /></svg>
        </button>
      </section>
      <nav v-if="multiple && current" aria-label="切换作品">
        <button aria-label="上一件作品" @click="step(-1)">
          <svg viewBox="0 0 24 24"><path d="M14 5l-7 7 7 7" /></svg>
        </button>
        <button class="counter" aria-label="查看全部作品" @click="show('index')">
          {{ number(Math.max(index, 0) + 1) }}<span>/ {{ number(items.length) }}</span>
        </button>
        <button aria-label="下一件作品" @click="step(1)">
          <svg viewBox="0 0 24 24"><path d="M10 5l7 7-7 7" /></svg>
        </button>
      </nav>
      <button v-if="multiple" class="view-mode" @click="solo = !solo">
        <svg viewBox="0 0 24 24">
          <path :d="solo ? 'M2 5h8v14H2zM14 5h8v14h-8z' : 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5'" />
        </svg>
        {{ solo ? '全景展厅' : '单作预览' }}
      </button>
      <footer v-if="ready && !loading && !failed">
        <svg viewBox="0 0 24 24">
          <rect x="5" y="1" width="14" height="22" rx="7" />
          <path d="M12 6v5" />
        </svg>
        {{ panoramic ? '移动视角' : '拖动环绕' }}<span>·</span
        ><span v-if="panoramic">靠近作品，点击进入，点空处激起波纹</span
        ><span v-else-if="!current">点击引爆星核</span
        ><template v-else><span class="scroll">滚轮缩放</span><span class="pinch">双指缩放</span></template>
      </footer>
      <button v-if="quiet" class="restore" aria-label="显示界面" @click="quiet = false">＋</button>
      <div class="flash" />
    </template>
    <a class="icp" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer">赣ICP备2026012918号-1</a>
    <dialog ref="dialog" :class="{ catalogue: panel === 'index' }" @cancel.prevent="close" @click.self="close">
      <article v-if="panel">
        <button class="close" aria-label="关闭" @click="close">×</button>
        <template v-if="panel === 'index'">
          <ExhibitIndex
            :items="items"
            :selected="current?.slug"
            :loading="loading"
            :error="error"
            @select="choose"
            @retry="load"
          />
          <button class="mobile-about" @click="show('about')">关于我 ↗</button>
        </template>
        <template v-else-if="panel === 'about'">
          <h2>{{ CREATOR.name }}</h2>
          <p>{{ CREATOR.title }}</p>
          <p>我用代码设计可以触摸的空间。这里的每一件作品都是独立的 HTML 体验。</p>
          <button @click="show('index')">作品索引 ↗</button>
        </template>
        <form v-else @submit.prevent="submitAccount">
          <div class="modes">
            <button type="button" :aria-pressed="accountMode === 'login'" @click="switchMode('login')">登录</button>
            <button type="button" :aria-pressed="accountMode === 'apply'" @click="switchMode('apply')">注册</button>
          </div>
          <p v-if="authSent">已提交，请等待审核。通过后用同一邮箱登录。</p>
          <template v-else>
            <label>邮箱<input v-model="authEmail" type="email" autocomplete="username" required /></label>
            <label
              >密码<input
                v-model="authPassword"
                type="password"
                :autocomplete="accountMode === 'login' ? 'current-password' : 'new-password'"
                minlength="8"
                required
            /></label>
            <p v-if="authError" role="alert">{{ authError }}</p>
            <button type="submit">{{ accountMode === 'login' ? '登录' : '提交申请' }}</button>
          </template>
        </form>
      </article>
    </dialog>
  </main>
</template>

<style scoped src="~/assets/winter.css"></style>
