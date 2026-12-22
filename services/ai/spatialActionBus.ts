import { rankProject } from '~/ai/tools'
import { COPY } from '~/data/copy'

export type SpatialAction =
  | { type: 'focus'; projectId: string }
  | { type: 'wireframe'; enabled: boolean }
  | { type: 'fullscreen'; projectId: string }
  | { type: 'none' }

const WIRE_ON = ['wireframe', '线框', '蓝图']
const WIRE_OFF = ['关闭线框', '实体', '玻璃模式']

export function actionFromUtterance(utterance: string, wireframe: boolean): SpatialAction {
  const folded = utterance.toLowerCase()
  if (WIRE_OFF.some((token) => folded.includes(token.toLowerCase()))) {
    return { type: 'wireframe', enabled: false }
  }
  if (WIRE_ON.some((token) => folded.includes(token.toLowerCase()))) {
    return { type: 'wireframe', enabled: !wireframe }
  }
  const project = rankProject(utterance)
  if (!project) return { type: 'none' }
  if (folded.includes('全屏') || folded.includes('fullscreen') || folded.includes('沉浸')) {
    return { type: 'fullscreen', projectId: project.id }
  }
  return { type: 'focus', projectId: project.id }
}

export function narrationFor(action: SpatialAction): string {
  if (action.type === 'wireframe') return action.enabled ? COPY.wireOn : COPY.wireOff
  if (action.type === 'none') return COPY.noMatch
  return COPY.focused
}
