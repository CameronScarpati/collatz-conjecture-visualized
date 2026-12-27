import { isValidElement, type ReactNode } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { DEFAULT_TRAJECTORY, DEFAULT_TREE } from '../config.ts'
import { TrajectoryControls } from '../ui/TrajectoryControls.tsx'
import { TreeControls } from '../ui/TreeControls.tsx'
import { TrajectoryView } from './TrajectoryView.tsx'
import { TreeView } from './TreeView.tsx'

/* The states of one component, without a DOM. */
const states = vi.hoisted(() => ({ slots: [] as unknown[], at: 0 }))
vi.mock('react', async (original) => ({
  ...(await original<typeof import('react')>()),
  useCallback: (callback: unknown) => callback,
  useState: (initial: unknown) => {
    const at = states.at++
    if (at === states.slots.length) states.slots.push(initial)
    const set = (next: unknown) => {
      states.slots[at] = typeof next === 'function' ? next(states.slots[at]) : next
    }
    return [states.slots[at], set]
  },
}))

beforeEach(() => {
  states.slots = []
})

interface ControlsProps {
  paused: boolean
  onPause: (paused: boolean) => void
}

/* The props a page hands to its controls, once no render changes a state. */
function propsOf(page: () => ReactNode, controls: unknown): ControlsProps {
  const find = (node: ReactNode): unknown => {
    if (Array.isArray(node)) return node.map(find).find(Boolean)
    if (!isValidElement<{ children?: ReactNode }>(node)) return undefined
    return node.type === controls ? node.props : find(node.props.children)
  }
  let before: string
  let props: unknown
  do {
    before = JSON.stringify(states.slots)
    states.at = 0
    props = find(page())
  } while (JSON.stringify(states.slots) !== before)
  return props as ControlsProps
}

it.each([
  ['trajectories', TrajectoryView, TrajectoryControls, DEFAULT_TRAJECTORY, { starts: [97] }],
  ['tree', TreeView, TreeControls, DEFAULT_TREE, { maxDepth: 12 }],
] as const)('a new run ends the pause: %s', (_name, view, panel, config, setting) => {
  const page = view as (props: object) => ReactNode
  const controls = (patch: object) =>
    propsOf(() => page({ config: { ...config, ...patch }, onConfigChange() {}, onPreset() {} }), panel)
  controls({}).onPause(true)
  expect(controls({}).paused).toBe(true)
  expect(controls(setting).paused).toBe(false)
})
