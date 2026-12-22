import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCatalog, searchCatalog, visibleProjects, wrapIndex } from '../utils/catalog.ts'
import { PORTFOLIO } from '../data/portfolio.ts'

test('small collections never show repeated gates', () => {
  for (const count of [0, 1, 2, 3]) {
    const gates = visibleProjects(0, count)
    assert.equal(gates.length, count)
    assert.equal(new Set(gates.map((g) => g.index)).size, count)
  }
})

test('a large collection wraps both ends and keeps the active gate centred', () => {
  for (const count of [4, 37, 1000]) {
    for (let i = 0; i < count; i++) {
      const visible = visibleProjects(i, count)
      assert.deepEqual(
        visible.map((g) => g.index),
        [(i + count - 1) % count, i, (i + 1) % count],
      )
      assert.equal(visible[1].slot, 1)
    }
    assert.equal(wrapIndex(-1, count), count - 1)
    assert.equal(wrapIndex(count, count), 0)
  }
})

test('filtering preserves source indices and scene identity', () => {
  const collection = Array.from({ length: 37 }, (_, i) => ({
    ...PORTFOLIO[0],
    id: 'example-' + i,
    category: i % 2 ? '奇数' : '偶数',
    demo: undefined,
    title: '实验 ' + i,
    kicker: 'Study',
    year: '2026',
    tags: ['webgl'],
  }))
  const entries = buildCatalog(collection)
  const result = searchCatalog(entries, '  STUDY  35 webgl 2026 ', '奇数')
  assert.deepEqual(
    result.map((e) => e.index),
    [35],
  )
  assert.equal(searchCatalog(entries, '35', '偶数').length, 0)
  assert.equal(result[0].scene, buildCatalog(collection.reverse())[1].scene)
  assert.ok(result[0].scene >= 3)
  assert.throws(() => buildCatalog([collection[0], collection[0]]), /重复/)
})
