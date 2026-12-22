import { PORTFOLIO_TAG_IDS, type PortfolioTagId } from '~/types/portfolio'

const TAG_ID_SET = new Set<string>(PORTFOLIO_TAG_IDS)

export const TAG_SYNONYMS: Record<string, readonly PortfolioTagId[]> = {
  webgl: ['webgl'],
  iiot: ['iiot'],
  realtime: ['realtime'],
  'dark-gold': ['dark-gold'],
  hft: ['hft'],
  fintech: ['fintech'],
  render3d: ['render3d'],
  ixd: ['ixd'],
  fullstack: ['fullstack'],
  工业: ['iiot', 'realtime'],
  物联网: ['iiot'],
  数字孪生: ['iiot', 'webgl', 'realtime'],
  孪生: ['iiot', 'webgl'],
  实时: ['realtime'],
  金融: ['fintech', 'hft'],
  金融科技: ['fintech', 'hft', 'dark-gold'],
  交易: ['hft', 'fintech'],
  贵金属: ['fintech', 'dark-gold'],
  暗黑: ['dark-gold'],
  黑金: ['dark-gold'],
  硬核: ['dark-gold', 'hft'],
  '3d': ['render3d'],
  三维: ['render3d'],
  配置器: ['render3d', 'ixd', 'fullstack'],
  产品: ['render3d', 'ixd'],
  全栈: ['fullstack'],
  交互: ['ixd'],
}

export function tokensFromUtterance(utterance: string): string[] {
  const folded = utterance.toLowerCase()
  const hits: string[] = []
  for (const key of Object.keys(TAG_SYNONYMS)) {
    if (folded.includes(key.toLowerCase())) hits.push(key)
  }
  return hits
}

export function tagsForToken(token: string): readonly PortfolioTagId[] {
  const direct = TAG_SYNONYMS[token] ?? TAG_SYNONYMS[token.toLowerCase()]
  if (direct) return direct
  if (TAG_ID_SET.has(token)) return [token as PortfolioTagId]
  return []
}
