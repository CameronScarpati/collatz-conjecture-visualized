import type { NumericScale } from './scales.ts'

/*
 * Pure canvas primitives. Every function takes its context and reads
 * nothing global but the pixel ratio in sizeCanvas, so the three views share one drawing vocabulary and
 * none of it needs React to test or reason about.
 */

export interface Margin {
  top: number
  right: number
  bottom: number
  left: number
}

export interface ChartLayout {
  width: number
  height: number
  margin: Margin
}

export interface PlotArea {
  x: number
  y: number
  w: number
  h: number
}

export const DEFAULT_MARGIN: Margin = { top: 18, right: 20, bottom: 30, left: 58 }

export function plotArea(layout: ChartLayout): PlotArea {
  const { width, height, margin } = layout
  return {
    x: margin.left,
    y: margin.top,
    w: Math.max(0, width - margin.left - margin.right),
    h: Math.max(0, height - margin.top - margin.bottom),
  }
}

export function clearCanvas(ctx: CanvasRenderingContext2D, layout: ChartLayout): void {
  ctx.clearRect(0, 0, layout.width, layout.height)
}

/* Backing store at device resolution, drawing in CSS pixel coordinates. */
export function sizeCanvas(
  canvas: HTMLCanvasElement,
  cssWidth: number,
  cssHeight: number,
): CanvasRenderingContext2D | null {
  const dpr = window.devicePixelRatio || 1
  canvas.width = Math.round(cssWidth * dpr)
  canvas.height = Math.round(cssHeight * dpr)
  canvas.style.width = `${cssWidth}px`
  canvas.style.height = `${cssHeight}px`
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  return ctx
}

/* Half-pixel offset keeps 1px hairlines crisp after the dpr transform. */
export function crisp(v: number): number {
  return Math.round(v) + 0.5
}

export interface AxisColors {
  grid: string
  label: string
}

export function drawGrid(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  yScale: NumericScale,
  tickValues: number[],
  color: string,
): void {
  const area = plotArea(layout)
  ctx.save()
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const t of tickValues) {
    const y = crisp(yScale(t))
    ctx.moveTo(area.x, y)
    ctx.lineTo(area.x + area.w, y)
  }
  ctx.stroke()
  ctx.restore()
}

export interface TickFormatters {
  x: (value: number) => string
  y: (value: number) => string
}

export function drawAxes(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  xScale: NumericScale,
  yScale: NumericScale,
  yTicks: number[],
  colors: AxisColors,
  font: string,
  format: TickFormatters,
  xTicks?: number[],
): void {
  const area = plotArea(layout)
  ctx.save()
  ctx.font = font
  ctx.fillStyle = colors.label
  ctx.strokeStyle = colors.grid
  ctx.lineWidth = 1

  const baseline = crisp(area.y + area.h)
  ctx.beginPath()
  ctx.moveTo(area.x, baseline)
  ctx.lineTo(area.x + area.w, baseline)
  ctx.stroke()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'top'
  for (const t of xTicks ?? xScale.ticks(6)) {
    if (!Number.isInteger(t)) continue
    const x = xScale(t)
    ctx.beginPath()
    ctx.moveTo(crisp(x), baseline)
    ctx.lineTo(crisp(x), baseline + 4)
    ctx.stroke()
    ctx.fillText(format.x(t), x, baseline + 7)
  }

  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  for (const t of yTicks) {
    ctx.fillText(format.y(t), area.x - 8, yScale(t))
  }
  ctx.restore()
}

export interface TraceStyle {
  color: string
  width: number
  alpha?: number
  dash?: number[]
}

/*
 * Incremental parity-colored strokes: each step from values[i] draws in
 * the color of the move leaving it. The steps go on in order: where they
 * lie closer than the line is wide, the later one covers the earlier, and
 * the path looks the same however many steps one call brings.
 */
export function drawParitySegments(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  xScale: NumericScale,
  yScale: NumericScale,
  values: Float64Array,
  fromStep: number,
  toStep: number,
  oddStyle: TraceStyle,
  evenStyle: TraceStyle,
): void {
  if (toStep <= fromStep) return
  const area = plotArea(layout)
  ctx.save()
  ctx.beginPath()
  ctx.rect(area.x, area.y, area.w, area.h)
  ctx.clip()
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  for (let i = fromStep; i < toStep; i += 1) {
    const v = values[i]
    const next = values[i + 1]
    if (v === undefined || next === undefined) continue
    const style = v % 2 === 1 ? oddStyle : evenStyle
    ctx.strokeStyle = style.color
    ctx.lineWidth = style.width
    ctx.globalAlpha = style.alpha ?? 1
    ctx.beginPath()
    ctx.moveTo(xScale(i), yScale(v))
    ctx.lineTo(xScale(i + 1), yScale(next))
    ctx.stroke()
  }
  ctx.restore()
}

/* Single-color polyline over a step range, for the low-alpha range mode. */
export function drawPolylineRange(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  xScale: NumericScale,
  yScale: NumericScale,
  values: Float64Array,
  fromStep: number,
  toStep: number,
  style: TraceStyle,
): void {
  const first = values[fromStep]
  if (toStep <= fromStep || first === undefined) return
  const area = plotArea(layout)
  ctx.save()
  ctx.beginPath()
  ctx.rect(area.x, area.y, area.w, area.h)
  ctx.clip()
  ctx.strokeStyle = style.color
  ctx.lineWidth = style.width
  ctx.globalAlpha = style.alpha ?? 1
  ctx.setLineDash(style.dash ?? [])
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(xScale(fromStep), yScale(first))
  for (let i = fromStep + 1; i <= toStep; i += 1) {
    const v = values[i]
    if (v === undefined) continue
    ctx.lineTo(xScale(i), yScale(v))
  }
  ctx.stroke()
  ctx.restore()
}

/*
 * Full trace redraw for rebuilds. Min-max envelope per pixel column once
 * points outnumber pixels: caps the path at two points per column while
 * preserving every spike, which stride sampling would silently drop.
 */
export function drawTrace(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  xScale: NumericScale,
  yScale: NumericScale,
  values: Float64Array,
  count: number,
  style: TraceStyle,
): void {
  const first = values[0]
  if (count < 2 || first === undefined) return
  const area = plotArea(layout)
  ctx.save()
  ctx.beginPath()
  ctx.rect(area.x, area.y, area.w, area.h)
  ctx.clip()
  ctx.strokeStyle = style.color
  ctx.lineWidth = style.width
  ctx.globalAlpha = style.alpha ?? 1
  ctx.setLineDash(style.dash ?? [])
  ctx.lineJoin = 'round'
  ctx.beginPath()
  if (count > area.w * 2) {
    decimatedPath(ctx, xScale, yScale, values, first, count)
  } else {
    ctx.moveTo(xScale(0), yScale(first))
    for (let i = 1; i < count; i += 1) {
      const v = values[i]
      if (v === undefined) continue
      ctx.lineTo(xScale(i), yScale(v))
    }
  }
  ctx.stroke()
  ctx.restore()
}

function decimatedPath(
  ctx: CanvasRenderingContext2D,
  xScale: NumericScale,
  yScale: NumericScale,
  values: Float64Array,
  first: number,
  count: number,
): void {
  let col = Math.round(xScale(0))
  let min = first
  let max = first
  let started = false
  const emit = (x: number, lo: number, hi: number) => {
    const yLo = yScale(lo)
    if (started) ctx.lineTo(x, yLo)
    else {
      ctx.moveTo(x, yLo)
      started = true
    }
    const yHi = yScale(hi)
    if (yHi !== yLo) ctx.lineTo(x, yHi)
  }
  for (let i = 1; i < count; i += 1) {
    const v = values[i]
    if (v === undefined) continue
    const x = Math.round(xScale(i))
    if (x === col) {
      if (v < min) min = v
      if (v > max) max = v
      continue
    }
    emit(col, min, max)
    col = x
    min = v
    max = v
  }
  emit(col, min, max)
}

/* The comet head marking where an animating branch currently is. */
export function drawHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  color: string,
  radius = 3,
): void {
  ctx.save()
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(x, y, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}

export interface MarkerPoint {
  x: number
  y: number
  label: string
}

export interface MarkerStyle {
  color: string
  /* Casing stroke behind the label so it stays legible over data. */
  casing: string
  font: string
}

const RING_RADIUS = 4
const RING_WIDTH = 1.5
/* Line box of the 11px label font, plus the casing around the glyphs. */
const LABEL_HEIGHT = 14
const LABEL_CASING = 3

export interface Box {
  left: number
  right: number
  top: number
  bottom: number
}

export interface PlacedLabel {
  label: string
  /* Anchor for textBaseline 'bottom'; align says which side it runs to. */
  x: number
  y: number
  align: 'left' | 'right'
  box: Box
}

/* The square around a ring, stroke included. */
export function ringBox(point: { x: number; y: number }): Box {
  const reach = RING_RADIUS + RING_WIDTH / 2
  return {
    left: point.x - reach,
    right: point.x + reach,
    top: point.y - reach,
    bottom: point.y + reach,
  }
}

export function boxesMeet(a: Box, b: Box): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
}

/*
 * Chooses which records get a label. Points come in ascending order, so
 * the last one is the newest record; labels go in from there back, and one
 * that would meet a ring or a label already placed is left out. A label
 * runs to the right of its ring unless that would leave the plot area.
 */
export function placeRecordLabels(
  points: readonly MarkerPoint[],
  widthOf: (label: string) => number,
  area: PlotArea,
): PlacedLabel[] {
  const taken = points.map(ringBox)
  const placed: PlacedLabel[] = []
  for (const point of points.toReversed()) {
    const width = widthOf(point.label)
    const align = point.x + 8 + width > area.x + area.w ? 'right' : 'left'
    const x = point.x + (align === 'right' ? -8 : 8)
    const y = point.y - 5
    const left = align === 'right' ? x - width : x
    const pad = LABEL_CASING / 2
    const box = {
      left: left - pad,
      right: left + width + pad,
      top: y - LABEL_HEIGHT,
      bottom: y,
    }
    if (taken.some((other) => boxesMeet(box, other))) continue
    taken.push(box)
    placed.push({ label: point.label, x, y, align, box })
  }
  return placed
}

/*
 * Record annotations: a small ring on every record, and a label beside the
 * latest ones that have room. Two passes so a ring never stamps over a
 * label.
 */
export function drawRecordMarkers(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  points: MarkerPoint[],
  style: MarkerStyle,
): void {
  if (points.length === 0) return
  ctx.save()
  ctx.font = style.font

  ctx.strokeStyle = style.color
  ctx.lineWidth = RING_WIDTH
  for (const point of points) {
    ctx.beginPath()
    ctx.arc(point.x, point.y, RING_RADIUS, 0, Math.PI * 2)
    ctx.stroke()
  }

  ctx.fillStyle = style.color
  ctx.textBaseline = 'bottom'
  ctx.lineWidth = LABEL_CASING
  ctx.strokeStyle = style.casing
  const widthOf = (label: string) => ctx.measureText(label).width
  for (const { label, x, y, align } of placeRecordLabels(points, widthOf, plotArea(layout))) {
    ctx.textAlign = align
    ctx.strokeText(label, x, y)
    ctx.fillText(label, x, y)
  }
  ctx.restore()
}

/* Histogram bars, drawn once when a stats run completes. */
export function drawBars(
  ctx: CanvasRenderingContext2D,
  layout: ChartLayout,
  xScale: NumericScale,
  yScale: NumericScale,
  bins: Uint32Array,
  binWidth: number,
  color: string,
): void {
  const area = plotArea(layout)
  const bottom = area.y + area.h
  ctx.save()
  ctx.fillStyle = color
  for (let i = 0; i < bins.length; i += 1) {
    const count = bins[i]
    if (count === undefined || count === 0) continue
    const x0 = xScale(i * binWidth)
    const x1 = xScale((i + 1) * binWidth)
    const y = yScale(count)
    ctx.fillRect(x0 + 0.5, y, Math.max(1, x1 - x0 - 1), bottom - y)
  }
  ctx.restore()
}
