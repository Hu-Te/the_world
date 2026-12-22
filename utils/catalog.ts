import type { PortfolioProject } from '~/types/portfolio'

export function wrapIndex(index: number, count: number) {
  return ((index % count) + count) % count
}

// Keep missing slots empty in small collections instead of repeating a project.
export function visibleProjects(index: number, count: number) {
  if (!count) return []
  const offsets = count === 1 ? [0] : count === 2 ? [0, 1] : [-1, 0, 1]
  return offsets.map((offset) => ({ slot: offset + 1, index: wrapIndex(index + offset, count) }))
}

export function sceneCode(item: PortfolioProject) {
  if (item.demo === 'twin') return 0
  if (item.demo === 'bullion') return 1
  if (item.demo === 'configurator') return 2
  // Generic exhibits get a stable colour and pattern independent of sort order.
  let hash = 2166136261
  for (const char of item.id) hash = Math.imul(hash ^ char.codePointAt(0)!, 16777619)
  // Mix high and low bits so sequential slugs get distinct colours.
  hash = Math.imul(hash ^ (hash >>> 16), 0x85ebca6b)
  hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
  return Math.fround(3 + ((hash ^ (hash >>> 16)) >>> 0) / 4294967296)
}

export function buildCatalog(items: readonly PortfolioProject[]) {
  const ids = new Set<string>()
  return items.map((item, index) => {
    if (!item.id.trim() || ids.has(item.id)) throw Error('作品 ID 为空或重复 ' + item.id)
    ids.add(item.id)
    return {
      item,
      index,
      scene: sceneCode(item),
      category: item.category || '其他',
      search: [item.id, item.title, item.shortTitle, item.kicker, item.category, item.year, item.summary, ...item.tags]
        .join(' ')
        .toLowerCase(),
    }
  })
}

export function searchCatalog(entries: ReturnType<typeof buildCatalog>, query: string, category: string) {
  const words = query.trim().toLowerCase().split(/\s+/)
  return entries.filter(
    (entry) => (!category || entry.category === category) && words.every((word) => entry.search.includes(word)),
  )
}
