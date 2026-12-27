import { describe, expect, it } from 'vitest'
import { DEFAULT_TREE, LABEL_MAX_LEVEL, TREE_PRESETS } from '../config.ts'
import { trajectory } from '../math/collatz.ts'
import { growCoral } from '../math/tree.ts'
import { boxesMeet } from './draw.ts'
import { nodesToLabel, placeNodeLabels } from './treeLabels.ts'

/* A number sits as deep in the tree as it has steps to 1. */
function numbersWithin(steps: number): number[] {
  return Array.from({ length: 98 }, (_, i) => i + 2).filter((n) => trajectory(n).steps <= steps)
}

describe('nodesToLabel', () => {
  const coral = growCoral(DEFAULT_TREE)
  const labeled = (level: number) =>
    nodesToLabel(coral, level)
      .map((i) => coral.nodes[i]!.value)
      .toSorted((a, b) => a - b)

  it('names every number below 100 on the levels grown so far', () => {
    expect(labeled(0)).toEqual([])
    for (const level of [1, 5, 11]) expect(labeled(level)).toEqual(numbersWithin(level))
  })

  it('stops at level 12 however deep the tree is', () => {
    expect(labeled(12)).toEqual(numbersWithin(12))
    expect(labeled(DEFAULT_TREE.maxDepth)).toEqual(numbersWithin(12))
  })

  it('copes with a tree shallower than the label limit', () => {
    const shallow = growCoral({ ...DEFAULT_TREE, maxDepth: 8 })
    expect(nodesToLabel(shallow, 8)).toHaveLength(numbersWithin(8).length)
  })
})

/* IBM Plex Mono advances 0.6 em per character, so 6.6px at 11px. */
const widthOf = (label: string) => label.length * 6.6

/* From a phone held upright to a wide screen, in pixels per edge. */
const SCALES = [11, 15, 18, 24, 38]
const CASES = TREE_PRESETS.flatMap(({ label, config }) =>
  SCALES.map((scale) => ({ label, config, scale })),
)

describe('placeNodeLabels', () => {
  function placer(config: typeof DEFAULT_TREE, scale: number) {
    const coral = growCoral(config)
    const x = Float32Array.from(coral.nodes, (node) => node.x * scale)
    const y = Float32Array.from(coral.nodes, (node) => -node.y * scale)
    return (level: number) => placeNodeLabels(coral, level, x, y, widthOf)
  }

  it.each(CASES)('prints no number over another: $label, $scale px', ({ config, scale }) => {
    const placed = placer(config, scale)(config.maxDepth)
    placed.forEach(({ box }, i) => {
      for (const other of placed.slice(i + 1)) expect(boxesMeet(box, other.box)).toBe(false)
    })
  })

  it.each(CASES)('shows a number at its node, wherever it has room: $label, $scale px', (c) => {
    const coral = growCoral(c.config)
    /* The digits in their casing: 11px high, 3px wider than the text. */
    const nodes = nodesToLabel(coral, c.config.maxDepth).map((i) => {
      const { value, depth, x, y } = coral.nodes[i]!
      const [cx, cy] = [Math.fround(x * c.scale), Math.fround(-y * c.scale)]
      const half = widthOf(String(value)) / 2 + 1.5
      const box = { left: cx - half, right: cx + half, top: cy - 5.5, bottom: cy + 5.5 }
      return { value, depth, x: cx, y: cy, box }
    })
    const placed = placer(c.config, c.scale)(c.config.maxDepth)
    const shown = placed.map(({ label, x, y }) => {
      const node = nodes.find(({ value }) => String(value) === label)!
      expect([x, y]).toEqual([node.x, node.y])
      return node
    })
    for (const node of nodes) {
      const over = shown.filter((other) => other !== node && boxesMeet(node.box, other.box))
      if (shown.includes(node)) expect(over).toEqual([])
      else {
        const first = (o: typeof node) => o.depth - node.depth || o.value - node.value
        expect(over.some((other) => first(other) < 0)).toBe(true)
      }
    }
  })

  it.each(CASES)('keeps what it shows while the tree grows: $label, $scale px', (c) => {
    const place = placer(c.config, c.scale)
    const shown = (level: number) => place(level).map(({ label }) => label)
    for (let level = 1; level <= LABEL_MAX_LEVEL; level += 1) {
      const before = shown(level - 1)
      expect(shown(level).slice(0, before.length)).toEqual(before)
    }
  })

  it('leaves no number out where there is room for all', () => {
    const placed = placer(DEFAULT_TREE, 100)(DEFAULT_TREE.maxDepth)
    expect(placed.map(({ label }) => Number(label)).toSorted((a, b) => a - b)).toEqual(
      numbersWithin(LABEL_MAX_LEVEL),
    )
  })
})
