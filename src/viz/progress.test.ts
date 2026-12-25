import { describe, expect, it } from 'vitest'
import { trajectory } from '../math/collatz.ts'
import { advanceProgress, createProgress, type ProgressBranch } from './progress.ts'

function branch(start: number): ProgressBranch {
  return { start, ...trajectory(start) }
}

describe('advanceProgress', () => {
  it('reports the maximum of the values shown so far at every step of 27', () => {
    const b = branch(27)
    const progress = createProgress()
    let highest = -1
    for (let step = 0; step <= b.steps; step += 1) {
      advanceProgress(progress, [b], step - 1, step)
      highest = Math.max(highest, b.values[step]!)
      expect(progress.peakValue).toBe(highest)
      expect(progress.peakN).toBe(27)
      expect(progress.longestSteps).toBe(step === 111 ? 111 : -1)
    }
    expect(progress.peakValue).toBe(9232)
  })

  it('counts a stopped branch at its last step and never as the longest home', () => {
    /* 319804831 stops at step 129, past the 111 steps of 27. */
    const branches = [branch(27), branch(319804831)]
    const progress = createProgress()
    advanceProgress(progress, branches, -1, 128)
    expect(progress.overflowed).toBe(0)
    advanceProgress(progress, branches, 128, 129)
    expect(progress.overflowed).toBe(1)
    expect(progress.longestN).toBe(27)
    expect(progress.longestSteps).toBe(111)
  })

  it('has start 1 home at step 0', () => {
    const progress = createProgress()
    advanceProgress(progress, [branch(1)], -1, 0)
    expect(progress).toEqual({
      longestN: 1,
      longestSteps: 0,
      peakN: 1,
      peakValue: 1,
      overflowed: 0,
    })
  })

  it('gives the same totals in one jump as step by step', () => {
    const branches = [6171, 97, 27, 871, 319804831].map(branch)
    const jump = createProgress()
    advanceProgress(jump, branches, -1, 261)
    const walk = createProgress()
    for (let step = 0; step <= 261; step += 1) advanceProgress(walk, branches, step - 1, step)
    expect(jump).toEqual(walk)
  })
})
