export interface ProceduralScore {
  resume: () => void
  suspend: () => void
  sweep: (energy: number) => void
  drive: (energy: number, frequency: number) => void
  dispose: () => void
}

const STEP = 0.3
const LEVEL = 0.26
// C major pentatonic. Notes are short and separate, with no held drone underneath.
const TUNE: Array<number | null> = [
  72, 74, 76, 79, 76, 74, 72, null, 74, 76, 79, 81, 79, 76, 74, null, 76, 79, 81, 79, 76, 74, 72, null, 74, 72, 69, 72,
  74, 76, 72, null,
]

export function createProceduralScore(): ProceduralScore | null {
  const Context = window.AudioContext
  try {
    return buildScore(new Context())
  } catch {
    return null
  }
}

function midiToHz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

function buildScore(ctx: AudioContext): ProceduralScore {
  const master = ctx.createGain()
  master.gain.value = 0
  master.connect(ctx.destination)

  let root = 0
  let next = 0
  let step = 0
  let disposed = false
  let hush = 0
  const timer = window.setInterval(() => {
    if (disposed || ctx.state !== 'running') return
    const horizon = ctx.currentTime + 0.4
    while (next < horizon) {
      const note = TUNE[step % TUNE.length]
      if (note !== null && note !== undefined) tone(ctx, master, note + root, next, 0.2, 0.045)
      next += STEP
      step += 1
    }
  }, 80)

  const fade = (value: number, seconds: number) => {
    const now = ctx.currentTime
    master.gain.cancelScheduledValues(now)
    master.gain.setTargetAtTime(value, now, seconds)
  }

  return {
    resume: () => {
      window.clearTimeout(hush)
      void ctx.resume()
      fade(LEVEL, 0.25)
    },
    suspend: () => {
      fade(0, 0.05)
      window.clearTimeout(hush)
      hush = window.setTimeout(() => {
        if (!disposed && master.gain.value < 0.02) void ctx.suspend()
      }, 220)
    },
    sweep: (energy) => {
      if (ctx.state !== 'running' || energy <= 0) return
      const now = ctx.currentTime
      const sweep = ctx.createOscillator()
      const envelope = ctx.createGain()
      sweep.type = 'sine'
      sweep.frequency.setValueAtTime(392, now)
      sweep.frequency.exponentialRampToValueAtTime(523, now + 0.22)
      envelope.gain.setValueAtTime(0.0001, now)
      envelope.gain.exponentialRampToValueAtTime(0.03 * energy, now + 0.04)
      envelope.gain.exponentialRampToValueAtTime(0.0001, now + 0.28)
      sweep.connect(envelope)
      envelope.connect(master)
      sweep.start(now)
      sweep.stop(now + 0.32)
      sweep.onended = () => {
        sweep.disconnect()
        envelope.disconnect()
      }
    },
    drive: (_energy, frequency) => {
      root = frequency > 1 ? 2 : frequency < 0.5 ? -2 : 0
      if (ctx.state === 'running') fade(LEVEL, 0.25)
    },
    dispose: () => {
      disposed = true
      window.clearInterval(timer)
      window.clearTimeout(hush)
      void ctx.close()
    },
  }
}

function tone(ctx: AudioContext, dest: AudioNode, midi: number, when: number, duration: number, level: number): void {
  const osc = ctx.createOscillator()
  osc.type = 'sine'
  osc.frequency.value = midiToHz(midi)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, when)
  gain.gain.exponentialRampToValueAtTime(level, when + 0.02)
  gain.gain.exponentialRampToValueAtTime(0.0001, when + duration)
  osc.connect(gain)
  gain.connect(dest)
  osc.start(when)
  osc.stop(when + duration + 0.02)
  osc.onended = () => {
    osc.disconnect()
    gain.disconnect()
  }
}
