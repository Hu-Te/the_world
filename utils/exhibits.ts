import type { PublicPage } from '~/pages/share/api'

const themes = {
  winter: ['WINTER LIGHTS', '#ffdfa2'],
  city: ['NIGHT CITY', '#84edff'],
  market: ['MARKET PULSE', '#ffbd76'],
  island: ['SKY ATELIER', '#b4f3ad'],
  bloom: ['SONIC BLOOM', '#ffad99'],
  butterfly: ['LUMEN FLIGHT', '#8dffda'],
  rift: ['PHOTON RIFT', '#ffc287'],
  ink: ['INK LANDSCAPE', '#f3d8ad'],
  speed: ['NEON DRIVE', '#ff7cac'],
  music: ['SOUND FIELD', '#ffafd7'],
  space: ['DEEP SPACE', '#c5b5ff'],
  ocean: ['OCEAN TIDES', '#8df5df'],
  boot: ['WORKSPACE BOOT', '#c5daff'],
  generative: ['GENERATIVE ART', '#b8dfff'],
} as const

export type Theme = keyof typeof themes
const forms = ['crystal', 'knot', 'torus', 'helix', 'star'] as const
type Form = (typeof forms)[number]

const subjects: [Theme, RegExp][] = [
  ['boot', /开机动画|启动动画|系统启动|workspace boot/i],
  ['winter', /圣诞|雪夜|christmas|xmas/i],
  ['island', /浮空岛|悬浮岛|空中岛|云上造物|造岛|岛屿建造|floating[ -]island|sky[ -]island|cloud[ -]atelier/i],
  ['butterfly', /蝴蝶|蝶翼|蝶舞|微光迁徙|butterfl(?:y|ies)|papilio|lumen[ -]flight/i],
  ['rift', /黑洞|引力边界|吸积盘|事件视界|black[ -]?hole|photon[ -]rift|accretion[ -]disk/i],
  ['ink', /水墨|山水画|山水手卷|烟岚|国画|青绿山水|ink[ -](?:passage|wash|landscape)/i],
  ['speed', /跑车|赛车|飙车|夜驰|竞速|赛道|氮气加速|racing|racecar|overdrive|synthwave/i],
  ['bloom', /声相|花瓣|花朵|音之花|音乐花园|花形|sonic[ -]bloom|petals?|floral/i],
  ['market', /股票|金融|行情|交易|贵金属|K线|finance|trading|stock|bullion/i],
  ['city', /城市|维港|建筑|天际线|楼宇|数字孪生|city|skyline|harbou?r/i],
  ['space', /宇宙|太空|银河|星空|星系|星球|行星|星云|galaxy|cosmos|orbit|planet|\bspace\b|nebula/i],
  ['ocean', /海洋|深海|海浪|潮汐|水面|波浪|ocean|tidal|tide|\bwaves?\b|\bsea\b/i],
  ['music', /音乐|音频|旋律|钢琴|节拍|声波|音律|音阶|和弦|乐器|music|audio|piano|sound/i],
]

function subject(...texts: string[]): Theme | undefined {
  for (const text of texts) {
    const hit = subjects.find(([, pattern]) => pattern.test(text))
    if (hit) return hit[0]
  }
}

function fingerprint(text: string) {
  let seed = 2166136261
  for (let i = 0; i < text.length; i++) seed = Math.imul(seed ^ text.charCodeAt(i), 16777619)
  return seed >>> 0
}

export const SAMPLE_BYTES = 32768
export const genericTitle = /^(?:index|untitled|document|home|main|未命名)(?:\.html?)?$/i

// Only scan bounded text. Never attach uploaded markup to a DOM or execute its scripts.
export function inspectHtml(source: string) {
  const text = source.slice(0, SAMPLE_BYTES)
  const markup = text.replace(/<!--[\s\S]*?(?:-->|$)|<(script|style)\b[^>]*>[\s\S]*?(?:<\/\1\s*>|$)/gi, ' ')
  const title = (markup.match(/<title\b[^>]*>([^<]{1,240})<\/title\s*>/i)?.[1] ?? '')
    .replace(/&amp;/gi, '&')
    .replace(/&nbsp;|\s+/gi, ' ')
    .trim()
    .slice(0, 80)
  // Treat the subject of the scene as stronger evidence than incidental UI controls.
  const heading = markup.match(/<h1\b[^>]*>([\s\S]{1,320}?)<\/h1\s*>/i)?.[1]?.replace(/<[^>]*>/g, '') ?? ''
  const canvas = markup.match(/<canvas\b[^>]*\baria-label\s*=\s*["']([^"']{1,250})["']/i)?.[1] ?? ''
  const content = markup
    .replace(/<button\b[^>]*>[\s\S]*?<\/button\s*>/gi, (button) =>
      /音乐|音效|音频|静音|music|sound|audio/i.test(button) ? ' ' : button,
    )
    .replace(
      /(?:开启|关闭|切换|播放|暂停|背景)\s*(?:背景)?音乐|(?:toggle|mute|enable|disable) (?:music|sound|audio)/gi,
      ' ',
    )
  const labels = Array.from(
    content.matchAll(/\b(?:aria-label|alt|content)\s*=\s*["']([^"']{1,250})["']/gi),
    (m) => m[1],
  ).join(' ')
  const copy = content.replace(/<[^>]{0,512}>/g, ' ')
  const theme = subject(title, heading, canvas, labels, copy)
  const palette = new Map<string, number>()
  for (const [hex] of text.matchAll(/#[\da-f]{6}\b/gi)) {
    const rgb = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
    const chroma = Math.max(...rgb) - Math.min(...rgb)
    if (chroma < 45 || Math.max(...rgb) < 120) continue
    palette.set(hex, (palette.get(hex) ?? 0) + chroma)
  }
  const color = [...palette].sort((a, b) => b[1] - a[1])[0]?.[0]
  return { title, theme, color, hash: fingerprint(text) }
}
export type HtmlProfile = ReturnType<typeof inspectHtml>

export function describeExhibit(page: PublicPage, profile?: HtmlProfile) {
  const name = page.title?.trim() || page.slug
  const summary = page.summary?.trim() || ''
  const theme = subject(name, profile?.title ?? '', summary) ?? profile?.theme ?? subject(page.slug) ?? 'generative'
  const [label, defaultAccent] = themes[theme]
  const seed = fingerprint(`${page.slug}:${name}:${summary}:${profile?.hash ?? ''}`)
  const stardust = theme === 'winter' && /no[eë]l|christmas|xmas|星尘|粒子|星雪/i.test(name)
  const [heading, line] = (profile?.title || name).split(/\s+[·|—]\s+/)
  const fileName = /^[a-z\d]+(?:[-_][a-z\d]+)+$/i.test(name)
  const title = genericTitle.test(name)
    ? (profile?.title && heading) || page.slug
    : name === profile?.title || (!profile?.title && line)
      ? heading
      : fileName
        ? name.replace(/[-_]/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase())
        : line?.includes(name) && heading
          ? heading
          : name
  const accents = ['#c3a1ff', '#67ecff', '#ffb389', '#ff99c9', '#6ffad6', '#a6bfff']
  const accent = theme === 'generative' ? accents[seed % accents.length] : stardust ? '#a6ecff' : defaultAccent
  return {
    slug: page.slug,
    href: `/p/${encodeURIComponent(page.slug)}/`,
    name,
    title,
    subtitle: summary || (title === heading && line ? line : ''),
    label: stardust ? 'STARDUST' : label,
    action: theme === 'boot' ? '播放动画' : '进入作品',
    featured: page.featured,
    seed,
    accent,
    pigment: profile?.color ?? accent,
    stardust,
    theme,
    form: theme === 'generative' ? forms[seed % forms.length] : undefined,
  }
}
export type Exhibit = ReturnType<typeof describeExhibit>

// A work shares a view with at most four neighbours (including wraparound).
// Five shapes guarantee a free silhouette. Never reassign it on camera movement.
export function galleryEditions(items: Exhibit[]) {
  const result: Exhibit[] = []
  const shape = (work: Exhibit) => work.form ?? (work.stardust ? 'stardust' : work.theme)
  for (const [i, work] of items.entries()) {
    const nearby = result.filter((_, j) => Math.min(i - j, items.length - i + j) <= 2).map(shape)
    if (!nearby.includes(shape(work))) {
      result.push(work)
      continue
    }
    const free: Form[] = forms.filter((form) => !nearby.includes(form))
    result.push({ ...work, form: free[work.seed % free.length] })
  }
  return result
}

// In a three-piece composition the active sculpture always occupies the foreground.
export function gallerySlots(items: Exhibit[], index: number, narrow: boolean) {
  const count = Math.min(items.length, narrow ? 2 : 3)
  const first = items.length <= 2 ? 0 : Math.max(0, index) - (count === 3 ? 1 : 0)
  const spacing = count === 3 ? 0.315 : narrow ? 0.48 : 0.42
  return Array.from({ length: count }, (_, i) => ({
    work: items[(first + i + items.length) % items.length],
    x: 0.5 + (i - (count - 1) / 2) * spacing,
  }))
}
export type GallerySlot = ReturnType<typeof gallerySlots>[number]

export function featuredPages(pages: PublicPage[]) {
  const seen = new Set<string>()
  return pages.filter((page) => {
    if (page?.featured !== true || typeof page.slug !== 'string') return false
    if (!page.slug || seen.has(page.slug) || /[/?#\\]/.test(page.slug) || /^\.{1,2}$/.test(page.slug)) return false
    seen.add(page.slug)
    return true
  })
}
