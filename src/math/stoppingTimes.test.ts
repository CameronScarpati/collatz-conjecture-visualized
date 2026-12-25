import { describe, expect, it } from 'vitest'
import { STATS_STOPS } from '../config.ts'
import { stepOnce, trajectory } from './collatz.ts'
import {
  advanceStoppingRun,
  buildHistogram,
  createStoppingRun,
} from './stoppingTimes.ts'

function completedRun(N: number) {
  const run = createStoppingRun(N)
  advanceStoppingRun(run, N)
  return run
}

/* What fn throws, so a test can pin both the error class and its message. */
function thrownBy(fn: () => unknown): unknown {
  try {
    fn()
  } catch (error) {
    return error
  }
  return undefined
}

describe('stopping-time runs', () => {
  it('memoizes correct totals for known values at N = 100', () => {
    const run = completedRun(100)
    expect(run.done).toBe(true)
    expect(run.steps[1]).toBe(0)
    expect(run.steps[2]).toBe(1)
    expect(run.steps[6]).toBe(8)
    expect(run.steps[27]).toBe(111)
    expect(run.steps[97]).toBe(118)
  })

  it('finds exactly the record setters below 100 (OEIS A006877)', () => {
    const run = completedRun(100)
    expect(run.records.map((r) => r.n)).toEqual([
      1, 2, 3, 6, 7, 9, 18, 25, 27, 54, 73, 97,
    ])
    expect(run.records.map((r) => r.steps)).toEqual([
      0, 1, 7, 8, 16, 19, 20, 23, 111, 112, 115, 118,
    ])
  })

  it('ends the record list at 6171 with 261 steps for N = 10000', () => {
    const run = completedRun(10_000)
    const last = run.records[run.records.length - 1]
    expect(last).toEqual({ n: 6171, steps: 261 })
    expect(run.maxSteps).toBe(261)
    expect(run.maxStepsN).toBe(6171)
  })

  it('peaks at 350 steps for n = 77031 below 100000', () => {
    const run = completedRun(100_000)
    expect(run.maxSteps).toBe(350)
    expect(run.maxStepsN).toBe(77031)
  })

  it('produces identical results in small quotas and in one pass', () => {
    const oneShot = completedRun(5_000)
    const chunked = createStoppingRun(5_000)
    /* Capped so a run that never finishes fails here instead of hanging. */
    for (let calls = 0; !chunked.done && calls < 5_000; calls += 1) {
      advanceStoppingRun(chunked, 137)
    }
    expect(chunked.done).toBe(true)
    expect(chunked.steps).toEqual(oneShot.steps)
    expect(chunked.records).toEqual(oneShot.records)
    expect(chunked.sumSteps).toBe(oneShot.sumSteps)
  })

  it('tracks the running mean input soundly', () => {
    const run = completedRun(1_000)
    let sum = 0
    for (let n = 1; n <= 1_000; n += 1) sum += run.steps[n]!
    expect(run.sumSteps).toBe(sum)
  })

  it('starts done only when there is nothing past n = 1 to compute', () => {
    expect(createStoppingRun(1).done).toBe(true)
    const run = createStoppingRun(2)
    expect(run.done).toBe(false)
    advanceStoppingRun(run, 1)
    expect(run.done).toBe(true)
    /* 2 -> 1 is one step, which beats the zero steps of n = 1. */
    expect(run.steps[2]).toBe(1)
    expect(run.records).toEqual([
      { n: 1, steps: 0 },
      { n: 2, steps: 1 },
    ])
  })

  it('computes exactly quota starts per call', () => {
    /*
     * From next = 2, a quota of 10 covers starts 2 through 11. 11 takes
     * 14 steps (11 34 17 52 26 13 40 20 10 5 16 8 4 2 1), and 12 must
     * still be untouched.
     */
    const run = createStoppingRun(100)
    advanceStoppingRun(run, 10)
    expect(run.next).toBe(12)
    expect(run.done).toBe(false)
    expect(run.steps[11]).toBe(14)
    expect(run.steps[12]).toBe(0)
  })

  it('is not done until N itself has been computed', () => {
    /* Starts 2 through 9 leave next at N = 10, which is still owed. */
    const run = createStoppingRun(10)
    advanceStoppingRun(run, 8)
    expect(run.next).toBe(10)
    expect(run.done).toBe(false)
    advanceStoppingRun(run, 8)
    expect(run.next).toBe(11)
    expect(run.done).toBe(true)
    /* 10 5 16 8 4 2 1 is six steps. */
    expect(run.steps[10]).toBe(6)
  })

  it('refuses a memo too short to hold a value the walk lands on', () => {
    /*
     * The memo only has slots 0 and 1. Start 2 falls straight to 1, but
     * 3 walks 10 5 16 8 4 2 and first dips below itself at 2, which has
     * no slot to read.
     */
    const run = createStoppingRun(10)
    run.steps = new Uint16Array(2)
    expect(thrownBy(() => advanceStoppingRun(run, 10))).toStrictEqual(
      new Error('run.steps has no entry for 2, which 3 needs (length 2)'),
    )
  })
})

describe('buildHistogram', () => {
  it('bins every n exactly once', () => {
    const run = completedRun(10_000)
    const histogram = buildHistogram(run)
    let total = 0
    for (const count of histogram.bins) total += count
    expect(total).toBe(10_000)
  })

  it('places 27 in a nonzero bin and finds a sensible mode', () => {
    const run = completedRun(1_000)
    const histogram = buildHistogram(run)
    expect(histogram.bins[Math.floor(run.steps[27]! / histogram.binWidth)]).toBeGreaterThan(0)
    expect(histogram.bins[histogram.modalBin]).toBe(histogram.maxCount)
    expect(histogram.maxCount).toBeGreaterThan(0)
  })

  it('bins the first ten starts to match hand-counted stopping times', () => {
    /*
     * Stopping times for n = 1 to 10 are 0 1 7 2 5 8 16 3 19 6, so the
     * max is 19 and width-5 bins [0,5) [5,10) [10,15) [15,20) hold
     * 4 4 0 2. Bins 0 and 1 tie at 4, and the mode is the first of them.
     */
    const run = completedRun(10)
    const histogram = buildHistogram(run)
    expect(Array.from(histogram.bins)).toEqual([4, 4, 0, 2])
    expect(histogram.maxCount).toBe(4)
    expect(histogram.modalBin).toBe(0)
    /* Width 10 folds them into [0,10) and [10,20), holding 8 and 2. */
    expect(Array.from(buildHistogram(run, 10).bins)).toEqual([8, 2])
    /*
     * Width 19 divides the max exactly, so the max opens a bin of its
     * own: [0,19) holds the other nine and [19,38) holds only n = 9.
     */
    expect(Array.from(buildHistogram(run, 19).bins)).toEqual([9, 1])
  })

  it('gives the default view a last bin that holds only its max', () => {
    /*
     * Below 100000 the max is 350 steps, reached only by 77031. That is
     * a multiple of the default width 5, so 350 / 5 + 1 = 71 bins.
     */
    const histogram = buildHistogram(completedRun(100_000))
    expect(histogram.bins.length).toBe(71)
    expect(histogram.bins[70]).toBe(1)
  })

  it('rejects a bin width that is not a finite number of at least 1', () => {
    const run = completedRun(10)
    const widths = [0, -5, Number.NaN, Number.POSITIVE_INFINITY, 0.5, 1e-7, Number.MIN_VALUE]
    for (const binWidth of widths) {
      expect(thrownBy(() => buildHistogram(run, binWidth))).toStrictEqual(
        new RangeError(`binWidth must be a finite number of at least 1, got ${binWidth}`),
      )
    }
  })

  it('gives each whole step its own bin at width 1', () => {
    /* The first ten starts take 0 1 7 2 5 8 16 3 19 6 steps. */
    const histogram = buildHistogram(completedRun(10), 1)
    expect(histogram.bins.length).toBe(20)
    const expected = new Array<number>(20).fill(0)
    for (const steps of [0, 1, 7, 2, 5, 8, 16, 3, 19, 6]) expected[steps] = 1
    expect(Array.from(histogram.bins)).toEqual(expected)
  })

  it('refuses a run whose N reaches past its memo', () => {
    /* The memo holds 0 through 10, so start 11 has no stored total. */
    const run = completedRun(10)
    run.N = 12
    expect(thrownBy(() => buildHistogram(run))).toStrictEqual(
      new Error('run.steps has no entry for 11 of N = 12 (length 11)'),
    )
  })

  it('refuses a run whose totals exceed its maxSteps', () => {
    /*
     * The true max below 10 is 19. Claiming 10 sizes three width-5 bins,
     * and 7, whose 16 steps belong in bin 3, is the first start to miss.
     */
    const run = completedRun(10)
    run.maxSteps = 10
    expect(thrownBy(() => buildHistogram(run))).toStrictEqual(
      new Error('stopping time 16 of 7 falls in bin 3, past the 3 bins that maxSteps 10 allows'),
    )
  })
})

describe('what the page says about the first million starts', () => {
  const run = completedRun(1_000_000)
  const total = (n: number): number => {
    const steps = run.steps[n]
    if (steps === undefined) throw new Error(`no total for ${n}`)
    return steps
  }

  it('has two humps at 100,000 starts, with a dip between them', () => {
    const startsIn = (low: number, high: number) => {
      let count = 0
      for (let n = 1; n <= 100_000; n += 1) if (total(n) >= low && total(n) <= high) count += 1
      return count
    }
    expect(startsIn(50, 59)).toBe(8_506)
    expect(startsIn(110, 119)).toBe(4_553)
    expect(startsIn(130, 139)).toBe(5_858)
  })

  it('finishes most starts in less than half the record at every limit offered', () => {
    for (const limit of STATS_STOPS) {
      let record = 0
      for (let n = 1; n <= limit; n += 1) record = Math.max(record, total(n))
      let quick = 0
      for (let n = 1; n <= limit; n += 1) if (total(n) < record / 2) quick += 1
      expect(quick / limit).toBeGreaterThan(0.5)
    }
  })

  it('climbs no higher than 56,991,483,520, from 704511', () => {
    /* Below its own start a path repeats one already walked. */
    let highest = 0
    let from = 0
    for (let n = 2; n < 1_000_000; n += 1) {
      for (let m = n; m >= n; m = stepOnce(m)) {
        if (m > highest) {
          highest = m
          from = n
        }
      }
    }
    expect(from).toBe(704_511)
    expect(highest).toBe(56_991_483_520)
    expect(trajectory(704_511).peak).toBe(56_991_483_520)
  })
})
