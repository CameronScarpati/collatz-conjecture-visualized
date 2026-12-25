import { describe, expect, it } from 'vitest'
import { DEFAULT_TREE } from '../config.ts'
import { trajectory } from '../math/collatz.ts'
import { growCoral } from '../math/tree.ts'
import { nodesToLabel } from './treeLabels.ts'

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
