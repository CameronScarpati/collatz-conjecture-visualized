import { describe, expect, it } from 'vitest'
import {
  DEFAULT_TRAJECTORY,
  DEFAULT_TREE,
  MAX_LIST_STARTS,
  MAX_RANGE_N,
  RANGE_N_MIN,
  SPEED_STOPS,
  STATS_STOPS,
  TRAJECTORY_PRESETS,
  TREE_BOUNDS,
  TREE_PRESETS,
  sameConfig,
  trajectoryRunKey,
  treeRunKey,
  type TrajectoryConfig,
  type TreeConfig,
} from './config.ts'
import { parseStarts } from './math/collatz.ts'

describe('trajectory presets', () => {
  it('stay inside every control bound so buttons cannot desync', () => {
    for (const preset of TRAJECTORY_PRESETS) {
      const cfg = preset.config
      expect(SPEED_STOPS).toContain(cfg.stepsPerSecond)
      expect(cfg.rangeN).toBeGreaterThanOrEqual(RANGE_N_MIN)
      expect(cfg.rangeN).toBeLessThanOrEqual(MAX_RANGE_N)
      const parsed = parseStarts(cfg.starts.join(', '), MAX_LIST_STARTS)
      expect(parsed).toEqual({ starts: cfg.starts })
    }
  })

  it('keeps the default on the log axis, where hailstones read best', () => {
    expect(DEFAULT_TRAJECTORY.yMode).toBe('log2')
  })
})

describe('tree presets', () => {
  it('stay inside the slider bounds', () => {
    for (const preset of TREE_PRESETS) {
      const cfg = preset.config
      expect(cfg.evenAngleDeg).toBeGreaterThanOrEqual(TREE_BOUNDS.evenAngleDeg.min)
      expect(cfg.evenAngleDeg).toBeLessThanOrEqual(TREE_BOUNDS.evenAngleDeg.max)
      expect(cfg.oddAngleDeg).toBeGreaterThanOrEqual(TREE_BOUNDS.oddAngleDeg.min)
      expect(cfg.oddAngleDeg).toBeLessThanOrEqual(TREE_BOUNDS.oddAngleDeg.max)
      expect(cfg.maxDepth).toBeGreaterThanOrEqual(TREE_BOUNDS.maxDepth.min)
      expect(cfg.maxDepth).toBeLessThanOrEqual(TREE_BOUNDS.maxDepth.max)
      expect(cfg.levelsPerSecond).toBeGreaterThanOrEqual(TREE_BOUNDS.levelsPerSecond.min)
      expect(cfg.levelsPerSecond).toBeLessThanOrEqual(TREE_BOUNDS.levelsPerSecond.max)
    }
  })
})

describe('stats stops', () => {
  it('ascend and stay within the Uint16 safe range', () => {
    for (let i = 1; i < STATS_STOPS.length; i += 1) {
      expect(STATS_STOPS[i]).toBeGreaterThan(STATS_STOPS[i - 1]!)
    }
    expect(STATS_STOPS[STATS_STOPS.length - 1]).toBe(1_000_000)
  })
})

describe('sameConfig', () => {
  it('matches identical configs and rejects one-field diffs', () => {
    expect(sameConfig(DEFAULT_TRAJECTORY, { ...DEFAULT_TRAJECTORY })).toBe(true)
    expect(sameConfig(DEFAULT_TRAJECTORY, { ...DEFAULT_TRAJECTORY, rangeN: 2 })).toBe(false)
    expect(
      sameConfig(DEFAULT_TRAJECTORY, { ...DEFAULT_TRAJECTORY, starts: [27, 28] }),
    ).toBe(false)
    expect(
      sameConfig(DEFAULT_TRAJECTORY, { ...DEFAULT_TRAJECTORY, starts: [28] }),
    ).toBe(false)
    expect(
      sameConfig(DEFAULT_TRAJECTORY, { ...DEFAULT_TRAJECTORY, starts: [27] }),
    ).toBe(true)
  })
})

/* The settings that leave the key alone when each is changed in turn. */
function keeping<T extends object>(runKey: (config: T) => string, base: T, other: T) {
  const settings = Object.keys(base) as (keyof T)[]
  return settings.filter(
    (setting) => runKey({ ...base, [setting]: other[setting] }) === runKey(base),
  )
}

describe('run keys', () => {
  it('change with every trajectory setting but the axis and the speed', () => {
    const other: TrajectoryConfig = {
      mode: 'range',
      starts: [28],
      rangeN: 101,
      yMode: 'linear',
      stepsPerSecond: 25,
    }
    expect(keeping(trajectoryRunKey, DEFAULT_TRAJECTORY, other)).toEqual([
      'yMode',
      'stepsPerSecond',
    ])
  })

  it('change with every tree setting but the speed and the labels', () => {
    const other: TreeConfig = {
      evenAngleDeg: 9,
      oddAngleDeg: 21,
      maxDepth: 27,
      levelsPerSecond: 5,
      labelSmall: true,
    }
    expect(keeping(treeRunKey, DEFAULT_TREE, other)).toEqual(['levelsPerSecond', 'labelSmall'])
  })
})
