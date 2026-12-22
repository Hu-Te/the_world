export const PORTFOLIO_TAG_IDS = [
  'webgl',
  'iiot',
  'realtime',
  'dark-gold',
  'hft',
  'fintech',
  'render3d',
  'ixd',
  'fullstack',
] as const

export type PortfolioTagId = (typeof PORTFOLIO_TAG_IDS)[number]

export interface PortfolioProject {
  id: string
  title: string
  shortTitle?: string
  category?: string
  demo?: 'twin' | 'bullion' | 'configurator'
  href?: string
  kicker: string
  summary: string
  tags: readonly PortfolioTagId[]
  themePrimary: string
  themeSecondary: string
  year: string
  systemNotes: string
}

export interface CreatorProfile {
  title: string
  name: string
}
