/*
 * Running totals for the trajectory readouts. They cover only the steps
 * already on screen, so a readout never spoils the race.
 */

export interface ProgressBranch {
  start: number
  values: Float64Array
  /* Index of the last value. */
  steps: number
  /* True when the branch stops at the exact integer limit, short of 1. */
  overflowed: boolean
}

export interface Progress {
  /* Longest branch that has reached 1; longestSteps is -1 before the first. */
  longestN: number
  longestSteps: number
  /* Highest value shown so far; peakValue is -1 before the first. */
  peakN: number
  peakValue: number
  /* Branches that have stopped short of 1. */
  overflowed: number
}

export function createProgress(): Progress {
  return { longestN: 0, longestSteps: -1, peakN: 0, peakValue: -1, overflowed: 0 }
}

/*
 * Takes in the values of the steps in (from, to]. Pass from = -1 to include
 * the starting values at step 0. Steps are visited in order across all
 * branches, so ties resolve the same way however the range is split.
 */
export function advanceProgress(
  progress: Progress,
  branches: readonly ProgressBranch[],
  from: number,
  to: number,
): void {
  for (let step = from + 1; step <= to; step += 1) {
    for (const branch of branches) {
      const value = branch.values[step]
      if (value === undefined) continue
      if (value > progress.peakValue) {
        progress.peakValue = value
        progress.peakN = branch.start
      }
      if (step !== branch.steps) continue
      if (branch.overflowed) {
        progress.overflowed += 1
      } else if (branch.steps > progress.longestSteps) {
        progress.longestSteps = branch.steps
        progress.longestN = branch.start
      }
    }
  }
}
