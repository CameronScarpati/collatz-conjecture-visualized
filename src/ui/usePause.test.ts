import { beforeEach, expect, it, vi } from 'vitest'
import { usePause } from './usePause.ts'

/* The states of one component, without a DOM. */
const states = vi.hoisted(() => ({ slots: [] as unknown[], at: 0 }))

vi.mock('react', () => ({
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

interface PageProps {
  runKey: string
  show: (pause: ReturnType<typeof usePause>) => void
}

function Page({ runKey, show }: PageProps) {
  show(usePause(runKey))
  return null
}

/* Renders again while a render changes a state, as React does. */
function render(runKey: string) {
  let page = { paused: false, toggle: () => {} }
  let before: string
  do {
    before = states.slots.join()
    states.at = 0
    Page({
      runKey,
      show: ([paused, setPaused]) => {
        page = { paused, toggle: () => setPaused((value) => !value) }
      },
    })
  } while (states.slots.join() !== before)
  return page
}

it('holds a run until it is resumed', () => {
  expect(render('a').paused).toBe(false)
  render('a').toggle()
  expect(render('a').paused).toBe(true)
  expect(render('a').paused).toBe(true)
  render('a').toggle()
  expect(render('a').paused).toBe(false)
})

it('ends with the run it was made in', () => {
  render('a').toggle()
  expect(render('a').paused).toBe(true)
  expect(render('b').paused).toBe(false)
  render('b').toggle()
  expect(render('b').paused).toBe(true)
  /* Nor does it come back with a run that has the same settings again. */
  expect(render('a').paused).toBe(false)
})
