import { projectById } from '~/ai/tools'
import { actionFromUtterance, narrationFor, type SpatialAction } from '~/services/ai/spatialActionBus'

export interface StreamChatProvider {
  stream: (input: string, signal: AbortSignal) => AsyncIterable<string>
}

export class MockSpatialAIProvider implements StreamChatProvider {
  constructor(
    private readonly readWireframe: () => boolean,
    private readonly onAction: (action: SpatialAction) => void,
  ) {}

  async *stream(input: string, signal: AbortSignal): AsyncIterable<string> {
    const action = actionFromUtterance(input, this.readWireframe())
    this.onAction(action)
    const projectId = action.type === 'focus' || action.type === 'fullscreen' ? action.projectId : ''
    const notes = projectId ? projectById(projectId)?.systemNotes : ''
    const text = [narrationFor(action), notes].filter(Boolean).join(' ')
    for (const glyph of text) {
      if (signal.aborted) return
      yield glyph
      await wait(18)
    }
  }
}

/** 后端 SSE 接通后，把 createChatProvider 的返回值换成这个类即可。 */
export class BackendSSEProvider implements StreamChatProvider {
  constructor(private readonly endpoint = '/api/chat/stream') {}

  async *stream(input: string, signal: AbortSignal): AsyncIterable<string> {
    const response = await fetch(this.endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json', accept: 'text/event-stream' },
      body: JSON.stringify({ message: input }),
      signal,
    })
    if (!response.ok || !response.body) throw new Error(`chat stream ${response.status}`)
    const reader = response.body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    while (!signal.aborted) {
      const chunk = await reader.read()
      if (chunk.done) return
      buffer += decoder.decode(chunk.value, { stream: true })
      const frames = buffer.split('\n\n')
      buffer = frames.pop() ?? ''
      for (const frame of frames) {
        const data = frame
          .split('\n')
          .filter((line) => line.startsWith('data:'))
          .map((line) => line.slice(5).trim())
          .join('')
        if (!data || data === '[DONE]') continue
        yield data
      }
    }
  }
}

export function createChatProvider(
  readWireframe: () => boolean,
  onAction: (action: SpatialAction) => void,
): StreamChatProvider {
  return new MockSpatialAIProvider(readWireframe, onAction)
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    window.setTimeout(resolve, ms)
  })
}
