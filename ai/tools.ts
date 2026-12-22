import { PORTFOLIO } from '~/data/portfolio'
import { tagsForToken, tokensFromUtterance } from '~/data/tagSynonyms'
import type { PortfolioProject, PortfolioTagId } from '~/types/portfolio'

export const SPATIAL_TOOLS = [
  {
    name: 'focusProjectByStyle',
    description: 'Rotate the camera to the portfolio piece that best matches a style utterance.',
    input: { tag: 'string' },
  },
  {
    name: 'toggleWireframeBlueprint',
    description: 'Switch the gallery between liquid glass and architectural wireframe.',
    input: { enabled: 'boolean' },
  },
  {
    name: 'summarizeDesignSystem',
    description: 'Explain the visual system of the focused project.',
    input: { projectId: 'string' },
  },
] as const

const WIRE_TOKENS = ['wireframe', '线框', '蓝图'] as const
const SUMMARY_TOKENS = ['summarize', '总结', '设计系统'] as const

export interface ParsedCommand {
  tool: (typeof SPATIAL_TOOLS)[number]['name']
  tag: string
  enabled: boolean
  projectId: string
}

export function parseCommand(utterance: string, focusedId: string | null, wireframe: boolean): ParsedCommand | null {
  const folded = utterance.toLowerCase()
  if (SUMMARY_TOKENS.some((token) => folded.includes(token.toLowerCase())) && focusedId) {
    return { tool: 'summarizeDesignSystem', tag: '', enabled: wireframe, projectId: focusedId }
  }
  const tokens = tokensFromUtterance(utterance)
  if (tokens.length === 0 && WIRE_TOKENS.some((token) => folded.includes(token.toLowerCase()))) {
    return { tool: 'toggleWireframeBlueprint', tag: '', enabled: !wireframe, projectId: focusedId ?? '' }
  }
  if (tokens.length > 0) {
    return { tool: 'focusProjectByStyle', tag: utterance, enabled: wireframe, projectId: focusedId ?? '' }
  }
  if (WIRE_TOKENS.some((token) => folded.includes(token.toLowerCase()))) {
    return { tool: 'toggleWireframeBlueprint', tag: '', enabled: !wireframe, projectId: focusedId ?? '' }
  }
  return null
}

export function rankProject(utterance: string): PortfolioProject | null {
  const tokens = tokensFromUtterance(utterance)
  let best: PortfolioProject | null = null
  let bestScore = 0
  for (const project of PORTFOLIO) {
    const score = scoreProject(project, tokens)
    if (score > bestScore) {
      best = project
      bestScore = score
    }
  }
  return best
}

function scoreProject(project: PortfolioProject, tokens: readonly string[]): number {
  let score = 0
  for (const token of tokens) {
    const tags: readonly PortfolioTagId[] = tagsForToken(token)
    for (const tag of tags) {
      if (project.tags.includes(tag)) score += 1
    }
  }
  return score
}

export function projectById(id: string): PortfolioProject | null {
  return PORTFOLIO.find((project) => project.id === id) ?? null
}
