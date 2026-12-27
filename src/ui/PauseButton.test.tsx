import type { ReactElement } from 'react'
import { beforeEach, expect, it, vi } from 'vitest'
import { PauseButton } from './PauseButton.tsx'

/* The one ref of the button, kept from render to render without a DOM. */
const ref = vi.hoisted(() => ({ current: undefined as unknown }))
vi.mock('react', () => ({
  useRef: (initial: unknown) => {
    ref.current ??= initial
    return ref
  },
}))

interface Handlers {
  children: string
  onMouseDown: () => void
  onClick: (event: { detail: number }) => void
}

const onChange = vi.fn()
const button = (paused: boolean) =>
  (PauseButton({ paused, disabled: false, onChange }) as ReactElement<Handlers>).props

const KEYBOARD = { detail: 0 }
const POINTER = { detail: 1 }

beforeEach(() => {
  ref.current = undefined
  onChange.mockClear()
})

it.each([true, false])('does what it said when the press began, paused %s', (paused) => {
  /* It said the other word at first. */
  button(!paused)
  button(paused).onMouseDown()
  button(paused).onClick(POINTER)
  /* Between press and click a field commits, and its new run plays. */
  button(paused).onMouseDown()
  button(!paused).onClick(POINTER)
  expect(onChange.mock.calls).toEqual([[!paused], [!paused]])
})

it.each([true, false])('does what it says to the keyboard, paused %s', (paused) => {
  /* A press let go outside the button is over. */
  button(!paused).onMouseDown()
  expect(button(paused).children).toBe(paused ? 'Resume' : 'Pause')
  button(paused).onClick(KEYBOARD)
  expect(onChange.mock.calls).toEqual([[!paused]])
})
