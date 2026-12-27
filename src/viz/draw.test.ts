import { describe, expect, it } from 'vitest'
import { STATS_STOPS } from '../config.ts'
import { trajectory } from '../math/collatz.ts'
import { formatInt } from '../math/format.ts'
import { advanceStoppingRun, createStoppingRun } from '../math/stoppingTimes.ts'
import {
  DEFAULT_MARGIN,
  boxesMeet,
  drawParitySegments,
  placeRecordLabels,
  plotArea,
  ringBox,
  type MarkerPoint,
} from './draw.ts'
import { makeLinearScale, statsYMax } from './scales.ts'

/* IBM Plex Mono advances 0.6 em per character, so 6.6px at 11px. */
const widthOf = (label: string) => label.length * 6.6

const run = createStoppingRun(1_000_000)
advanceStoppingRun(run, run.N)

/* Keeps the color of every stroke. */
class StrokeLog {
  strokeStyle = ''
  strokes: string[] = []
  lines: number[][] = []
  save() {}
  restore() {}
  beginPath() {}
  rect() {}
  clip() {}
  moveTo(x: number, y: number) {
    this.lines.push([x, y])
  }
  lineTo(x: number, y: number) {
    this.lines.at(-1)?.push(x, y)
  }
  stroke() {
    this.strokes.push(this.strokeStyle)
  }
}

describe('drawParitySegments', () => {
  it('draws the steps in order, each in the color of its move', () => {
    const { values, steps } = trajectory(27)
    const log = new StrokeLog()
    const scale = makeLinearScale([0, 1], [0, 1])
    drawParitySegments(
      log as unknown as CanvasRenderingContext2D,
      { width: 100, height: 100, margin: DEFAULT_MARGIN },
      scale,
      scale,
      values,
      0,
      steps,
      { color: 'odd', width: 2 },
      { color: 'even', width: 2 },
    )
    expect(log.strokes).toHaveLength(111)
    expect(log.strokes).toEqual(
      Array.from(values.slice(0, steps), (value) => (value % 2 === 1 ? 'odd' : 'even')),
    )
    expect(log.lines).toEqual(
      Array.from({ length: steps }, (_, i) => [i, values[i], i + 1, values[i + 1]]),
    )
  })
})

/* Desktop panel, phone held upright, phone held sideways. */
const SIZES = [
  { width: 642, height: 378 },
  { width: 324, height: 338 },
  { width: 610, height: 160 },
]
const CASES = STATS_STOPS.flatMap((maxN) => SIZES.map((size) => ({ maxN, ...size })))

describe('placeRecordLabels', () => {
  it.each(CASES)(
    'labels the newest record and overlaps nothing at $maxN starts, $width by $height',
    ({ maxN, width, height }) => {
      const area = plotArea({ width, height, margin: DEFAULT_MARGIN })
      const x = makeLinearScale([1, maxN], [area.x, area.x + area.w])
      const y = makeLinearScale([0, statsYMax(maxN)], [area.y + area.h, area.y])
      const points: MarkerPoint[] = run.records
        .filter((record) => record.n <= maxN)
        .map((record) => ({
          x: x(record.n),
          y: y(record.steps),
          label: `${formatInt(record.n)} in ${formatInt(record.steps)}`,
        }))
      const placed = placeRecordLabels(points, widthOf, area)

      expect(placed[0]?.label).toBe(points.at(-1)?.label)
      placed.forEach(({ box }, i) => {
        expect(box.left).toBeGreaterThanOrEqual(0)
        expect(box.top).toBeGreaterThanOrEqual(0)
        expect(box.right).toBeLessThanOrEqual(width)
        for (const point of points) expect(boxesMeet(box, ringBox(point))).toBe(false)
        for (const other of placed.slice(i + 1)) {
          expect(boxesMeet(box, other.box)).toBe(false)
        }
      })
    },
  )
})
