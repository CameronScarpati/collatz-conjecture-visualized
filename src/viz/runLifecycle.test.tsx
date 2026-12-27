import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_TRAJECTORY, DEFAULT_TREE } from '../config.ts'
import { useReducedMotion } from '../ui/useReducedMotion.ts'
import { TrajectoryCanvas } from './TrajectoryCanvas.tsx'
import { TreeCanvas } from './TreeCanvas.tsx'

/* Refs and effects without a DOM: the canvases hold their whole run in refs
   and skip drawing while there is no element to draw on. */
const hooks = vi.hoisted(() => ({
  slots: [] as { current?: unknown; deps?: readonly unknown[] | undefined }[],
  at: 0,
  effects: [] as (() => void)[],
  frame: (_dt: number) => {},
}))

vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useRef: (initial: unknown) => (hooks.slots[hooks.at++] ??= { current: initial }),
  useEffect: (run: () => void, deps?: readonly unknown[]) => {
    const at = hooks.at++
    const before = hooks.slots[at]?.deps
    if (before && deps?.every((dep, i) => Object.is(dep, before[i]))) return
    hooks.slots[at] = { deps }
    hooks.effects.push(run)
  },
}))
vi.mock('../ui/useReducedMotion.ts', () => ({ useReducedMotion: vi.fn(() => false) }))
vi.mock('./useAnimationLoop.ts', () => ({
  useAnimationLoop: (frame: (dt: number) => void) => {
    hooks.frame = frame
  },
}))

let changed = false

beforeEach(() => {
  changed = false
  hooks.slots = []
  vi.mocked(useReducedMotion).mockReturnValue(false)
  vi.useFakeTimers()
  vi.stubGlobal('window', globalThis)
})

interface Props {
  paused: boolean
  finishToken: number
  restartToken: number
  onReadout: (readout: { done: boolean }) => void
}

describe.each([
  [
    'trajectory',
    (props: Props) =>
      TrajectoryCanvas({ config: { ...DEFAULT_TRAJECTORY, starts: changed ? [97] : [27] }, ...props }),
  ],
  [
    'tree',
    (props: Props) =>
      TreeCanvas({ config: { ...DEFAULT_TREE, maxDepth: changed ? 9 : 12 }, ...props }),
  ],
])('a paused %s run', (_name, Canvas) => {
  let done = false
  const render = (paused: boolean, finishToken = 0, restartToken = 0) => {
    hooks.at = 0
    Canvas({ paused, finishToken, restartToken, onReadout: (readout) => (done = readout.done) })
    for (const run of hooks.effects.splice(0)) run()
  }
  const play = (ms: number) => {
    for (let t = 0; t < ms; t += 50) {
      vi.advanceTimersByTime(50)
      hooks.frame(50)
    }
    vi.advanceTimersByTime(250)
  }

  it('keeps the rest of its hold for after the pause', () => {
    render(false, 1)
    play(700)
    render(true, 1)
    play(4000)
    render(false, 1)
    play(300)
    expect(done).toBe(true)
    play(2000)
    expect(done).toBe(false)
  })

  it('starts again on a restart', () => {
    render(true, 1)
    expect(done).toBe(true)
    render(true, 1, 1)
    expect(done).toBe(false)
  })

  it('starts again with a new setting', () => {
    render(true, 1)
    expect(done).toBe(true)
    changed = true
    render(true, 1)
    expect(done).toBe(false)
  })

  it('is not emptied when reduced motion is switched on and off', () => {
    render(false)
    play(500)
    render(true)
    vi.mocked(useReducedMotion).mockReturnValue(true)
    render(true)
    expect(done).toBe(true)
    vi.mocked(useReducedMotion).mockReturnValue(false)
    render(true)
    play(3000)
    expect(done).toBe(true)
  })
})
