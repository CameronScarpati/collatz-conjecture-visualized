import { LABEL_BELOW, LABEL_MAX_LEVEL } from '../config.ts'
import type { Coral } from '../math/tree.ts'

/*
 * Indices of the nodes the label option names once the tree has grown to
 * drawnLevel. The root is left out, since its 1 is always on the canvas.
 */
export function nodesToLabel(coral: Coral, drawnLevel: number): number[] {
  const end = coral.levelOffsets[Math.min(drawnLevel, LABEL_MAX_LEVEL) + 1] ?? coral.nodes.length
  const indices: number[] = []
  for (let i = 1; i < end; i += 1) {
    const node = coral.nodes[i]
    if (node !== undefined && node.value < LABEL_BELOW) indices.push(i)
  }
  return indices
}
