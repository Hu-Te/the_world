import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  describeExhibit,
  featuredPages,
  galleryEditions,
  gallerySlots,
  inspectHtml,
  SAMPLE_BYTES,
} from '../utils/exhibits.ts'

test('featured works retain different silhouettes even when HTML sampling times out', () => {
  const titles = [
    '微光迁徙 · Lumen Flight',
    '引力边界 · Photon Rift',
    '烟岚渡 · Ink Passage',
    '霓虹夜驰 · Neon Overdrive',
    '声相花园 · Sonic Bloom',
    '云上造物 · Cloud Atelier',
    '潮汐核 · Tidal Core',
    '北极来信 · 一棵会唱歌的圣诞树',
  ]
  for (const sample of [true, false]) {
    const works = titles.map((title, i) =>
      describeExhibit(
        { title, slug: `id-${i}` },
        sample ? inspectHtml(`<title>${title}</title><button aria-label="开启音乐"></button><p>行星环</p>`) : undefined,
      ),
    )
    assert.deepEqual(
      works.map((w) => w.theme),
      ['butterfly', 'rift', 'ink', 'speed', 'bloom', 'island', 'ocean', 'winter'],
    )
    assert.equal(works[0].title, '微光迁徙')
    assert.deepEqual(galleryEditions(works), works)
  }
  assert.equal(inspectHtml('<button aria-label="开启音乐"></button><p>建造浮空岛</p>').theme, 'island')
  assert.equal(inspectHtml('<button>音乐</button><p>折纸</p>').theme, undefined)
  assert.equal(inspectHtml('<canvas aria-label="蝶翼"></canvas><p>行星环</p>').theme, 'butterfly')
})

test('each three-slot view has distinct shapes including the wraparound and preserves click targets', () => {
  for (const title of ['星球', '折纸', '音乐', '圣诞']) {
    for (let count = 1; count <= 12; count++) {
      const works = Array.from({ length: count }, (_, i) => describeExhibit({ slug: `id-${i}`, title }))
      const items = galleryEditions(works)
      assert.deepEqual(
        items.map((w) => w.slug),
        works.map((w) => w.slug),
      )
      assert.deepEqual(galleryEditions(works), items)
      for (let i = 0; i < count; i++) {
        const view = gallerySlots(items, i, false).map((s) => s.work)
        assert.ok(view.every((w) => items.includes(w)))
        assert.equal(new Set(view.map((w) => w.form ?? w.theme)).size, view.length)
      }
    }
  }
})

test('new uploads derive a stable entrance from their HTML without slug rules or execution', () => {
  const page = { slug: 'new-upload-358', title: 'index' }
  const html = '<title>Studio</title><button aria-label="重播开机动画"></button><style>b{color:#ff2255}</style>'
  const profile = inspectHtml(html)
  const work = describeExhibit(page, profile)
  assert.equal(work.title, 'Studio')
  assert.equal(work.theme, 'boot')
  assert.equal(work.pigment, '#ff2255')
  assert.equal(work.href, '/p/new-upload-358/')
  assert.equal(describeExhibit({ ...page, slug: 'random' }, profile).theme, 'boot')
  assert.deepEqual(work, describeExhibit(page, inspectHtml(html)))
  const other = describeExhibit(page, inspectHtml('<title>折纸</title><script>throw Error("城市")</script>'))
  assert.equal(other.theme, 'generative')
  assert.notEqual(work.seed, other.seed)
  assert.equal(inspectHtml(' '.repeat(SAMPLE_BYTES) + '<title>城市</title>').theme, undefined)
  const game = inspectHtml('<title>Saltline</title><p>Raising the terminal</p><script>new AudioContext()</script>')
  assert.equal(game.theme, undefined)
  assert.equal(
    describeExhibit({ slug: 'work-1', title: 'Saltline', summary: '', featured: true }, game).theme,
    'generative',
  )
  assert.equal(inspectHtml('<title>夜的音乐</title>').theme, 'music')
})

test('panorama keeps both winter works distinct and never duplicates an entry', () => {
  const works = featuredPages([
    { slug: 'chrimas', title: 'noel-christmas-tree', featured: true },
    { slug: 'chrimase', title: '圣诞树', featured: true },
  ]).map((page) => describeExhibit(page))
  assert.deepEqual(
    works.map((w) => w.stardust),
    [true, false],
  )
  for (const narrow of [false, true]) {
    assert.deepEqual(gallerySlots([], -1, narrow), [])
    assert.deepEqual(
      gallerySlots(works, 1, narrow).map((s) => s.work),
      works,
    )
    assert.deepEqual(gallerySlots(works, 0, narrow), gallerySlots(works, 1, narrow))
  }
})

test('a large panorama wraps to adjacent works with the active work always visible', () => {
  const items = Array.from({ length: 12 }, (_, index) => describeExhibit({ slug: `show-${index}`, title: '星球' }))
  assert.deepEqual(
    gallerySlots(items, -1, false).map((s) => s.work),
    [items[11], items[0], items[1]],
  )
  assert.deepEqual(
    gallerySlots(items, 11, true).map((s) => s.work),
    [items[11], items[0]],
  )
})

test('empty or unfeatured results never fall back to public pages', () => {
  assert.deepEqual(featuredPages([]), [])
  const pages = [
    { slug: 'chrimase', title: '圣诞树', featured: false },
    { slug: 'night', title: '城市' },
    { slug: 'music', title: '乐章', featured: 'false' },
  ]
  assert.deepEqual(featuredPages(pages), [])
})

test('the main gallery keeps only explicitly featured works in server order without duplicates', () => {
  const items = featuredPages([
    { slug: 'chrimase', title: '圣诞树', featured: true },
    { slug: 'night', title: '城市', featured: false },
    { slug: 'music', title: '乐章', featured: true },
    { slug: 'chrimase', title: '圣诞树', featured: true },
  ])
  assert.deepEqual(
    items.map((item) => item.slug),
    ['chrimase', 'music'],
  )
  assert.equal(items[0].featured, true)
  const work = describeExhibit(items[0], inspectHtml('<title>北极来信 · 一棵会唱歌的圣诞树</title>'))
  assert.equal(work.title, '北极来信')
  assert.equal(work.href, '/p/chrimase/')
})

test('art direction honors metadata and unknown works receive a generative sculpture', () => {
  const describe = (title, summary = '', slug = 'study') => describeExhibit({ title, summary, slug })
  assert.equal(describe('城市', '星球', 'music').theme, 'city')
  assert.equal(describe('旅程', '星球', 'music').theme, 'space')
  assert.equal(describe('旅程', '', 'music').theme, 'music')
  assert.equal(describe('海浪').theme, 'ocean')
  assert.equal(describe('行情').theme, 'market')
  assert.equal(describe('index', '', 'bot').theme, 'generative')
  assert.equal(describe('index', '', 'bot').href, '/p/bot/')
  assert.equal(describe('index').theme, 'generative')
  assert.equal(describe('折纸').theme, 'generative')
  assert.equal(describe('折纸').href, '/p/study/')
  assert.equal(describe('星球').seed, describe('星球').seed)
  assert.notEqual(describe('星球').seed, describe('星球', '', 'other').seed)
})

test('only single-segment work identifiers can produce preview URLs', () => {
  const items = featuredPages(
    ['', '.', '..', 'a/b', 'a\\b', 'a?b', 'a#b'].map((slug) => ({ slug, title: '作品', featured: true })),
  )
  assert.deepEqual(items, [])
})
