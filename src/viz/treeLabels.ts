import { LABEL_BELOW, LABEL_MAX_LEVEL } from '../config.ts'
import type { Coral } from '../math/tree.ts'
import { boxesMeet, type Box } from './draw.ts'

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

/* Height of the digits in the 11px label font, plus the casing around them. */
const LABEL_HEIGHT = 11
const LABEL_CASING = 3

export interface NodeLabel {
  label: string
  /* The node, which is also the center of the label. */
  x: number
  y: number
  box: Box
}

/*
 * The labels that have room. They go in level by level, the smaller number
 * first, and one that would meet a label already placed is left out. So a
 * label that is shown stays when the tree grows on.
 */
export function placeNodeLabels(
  coral: Coral,
  drawnLevel: number,
  screenX: Float32Array,
  screenY: Float32Array,
  widthOf: (label: string) => number,
): NodeLabel[] {
  const nodes: { depth: number; value: number; x: number; y: number }[] = []
  for (const i of nodesToLabel(coral, drawnLevel)) {
    const node = coral.nodes[i]
    const x = screenX[i]
    const y = screenY[i]
    if (node === undefined || x === undefined || y === undefined) continue
    nodes.push({ depth: node.depth, value: node.value, x, y })
  }
  nodes.sort((a, b) => a.depth - b.depth || a.value - b.value)

  const placed: NodeLabel[] = []
  for (const { value, x, y } of nodes) {
    const label = String(value)
    const reach = (widthOf(label) + LABEL_CASING) / 2
    const box = {
      left: x - reach,
      right: x + reach,
      top: y - LABEL_HEIGHT / 2,
      bottom: y + LABEL_HEIGHT / 2,
    }
    if (!placed.some((other) => boxesMeet(box, other.box))) placed.push({ label, x, y, box })
  }
  return placed
}
