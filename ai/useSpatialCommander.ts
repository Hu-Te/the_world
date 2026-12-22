import { COPY } from '~/data/copy'
import { parseCommand, projectById, rankProject, SPATIAL_TOOLS } from '~/ai/tools'

export type LanguageAvailability = 'ready' | 'fallback'

interface LanguageSession {
  prompt: (input: string) => Promise<string>
  destroy: () => void
}

interface LanguageModelApi {
  availability: () => Promise<string>
  create: () => Promise<LanguageSession>
}

export interface CommanderBridge {
  focusedId: () => string | null
  wireframe: () => boolean
  focus: (id: string) => Promise<void>
  setWireframe: (enabled: boolean) => void
}

let session: LanguageSession | null = null
let availability: LanguageAvailability | null = null

export async function languageAvailability(): Promise<LanguageAvailability> {
  if (availability) return availability
  const api = readLanguageModel()
  if (!api) {
    availability = 'fallback'
    return availability
  }
  try {
    const state = await api.availability()
    if (state !== 'available') {
      availability = 'fallback'
      return availability
    }
    session = await api.create()
    availability = 'ready'
  } catch {
    availability = 'fallback'
  }
  return availability
}

export async function executeUtterance(utterance: string, bridge: CommanderBridge): Promise<string> {
  const parsed = (await commandFromModel(utterance, bridge)) ?? parseCommand(utterance, bridge.focusedId(), bridge.wireframe())
  if (!parsed) return COPY.noMatch
  if (parsed.tool === 'toggleWireframeBlueprint') {
    bridge.setWireframe(parsed.enabled)
    return parsed.enabled ? COPY.wireOn : COPY.wireOff
  }
  if (parsed.tool === 'summarizeDesignSystem') {
    return summarize(parsed.projectId || bridge.focusedId())
  }
  const project = rankProject(parsed.tag || utterance)
  if (!project) return COPY.noMatch
  await bridge.focus(project.id)
  return `${COPY.focused} · ${project.title}`
}

async function summarize(projectId: string | null): Promise<string> {
  const project = projectId ? projectById(projectId) : null
  if (!project) return COPY.noMatch
  if (!session) return project.systemNotes
  try {
    const reply = await session.prompt(
      `用中文写两句，说明这个网页设计的视觉语言、动效和难点。不要列清单。素材：${project.systemNotes}`,
    )
    return reply.trim() || project.systemNotes
  } catch {
    return project.systemNotes
  }
}

async function commandFromModel(utterance: string, bridge: CommanderBridge): Promise<ReturnType<typeof parseCommand>> {
  if (!session) return null
  const schema = JSON.stringify(SPATIAL_TOOLS)
  try {
    const reply = await session.prompt(
      `Choose one tool and reply with JSON only: {"tool":"","tag":"","enabled":false,"projectId":""}. Tools: ${schema}. Focused: ${bridge.focusedId() ?? 'none'}. Wireframe: ${bridge.wireframe()}. User: ${utterance}`,
    )
    return parseModelJson(reply, bridge)
  } catch {
    return null
  }
}

function parseModelJson(reply: string, bridge: CommanderBridge): ReturnType<typeof parseCommand> {
  const start = reply.indexOf('{')
  const end = reply.lastIndexOf('}')
  if (start < 0 || end <= start) return null
  const raw: unknown = JSON.parse(reply.slice(start, end + 1))
  if (!isRecord(raw) || typeof raw.tool !== 'string') return null
  if (raw.tool === 'focusProjectByStyle' && typeof raw.tag === 'string') {
    return { tool: 'focusProjectByStyle', tag: raw.tag, enabled: bridge.wireframe(), projectId: bridge.focusedId() ?? '' }
  }
  if (raw.tool === 'toggleWireframeBlueprint') {
    const enabled = typeof raw.enabled === 'boolean' ? raw.enabled : !bridge.wireframe()
    return { tool: 'toggleWireframeBlueprint', tag: '', enabled, projectId: bridge.focusedId() ?? '' }
  }
  if (raw.tool === 'summarizeDesignSystem') {
    const projectId = typeof raw.projectId === 'string' && raw.projectId ? raw.projectId : (bridge.focusedId() ?? '')
    return { tool: 'summarizeDesignSystem', tag: '', enabled: bridge.wireframe(), projectId }
  }
  return null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function readLanguageModel(): LanguageModelApi | null {
  const host = window as Window & {
    LanguageModel?: LanguageModelApi
    ai?: { languageModel?: LanguageModelApi }
  }
  return host.LanguageModel ?? host.ai?.languageModel ?? null
}

export function destroyLanguageSession(): void {
  session?.destroy()
  session = null
}
