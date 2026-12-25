import { describe, expect, it } from 'vitest'
import styles from '../index.css?raw'
import tokens from './tokens.css?raw'

/* Every declaration block whose selector is exactly the one given. */
function blocks(css: string, selector: string): string[] {
  return css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .split('}')
    .map((rule) => rule.split('{').slice(-2))
    .filter(([head]) => head?.trim() === selector)
    .map(([, body]) => body ?? '')
}

/* The color token that a rule of index.css uses for a property. */
function tokenOf(selector: string, property: string): string {
  const [body = ''] = blocks(styles, selector)
  const match = new RegExp(`(?:^|[\\s;])${property}:[^;]*var\\((--[\\w-]+)\\)`).exec(body)
  if (!match?.[1]) throw new Error(`no ${property} token in ${selector}`)
  return match[1]
}

function colorOf(token: string, theme: string): string {
  const [body = ''] = blocks(tokens, theme)
  const match = new RegExp(`${token}: (#[0-9A-Fa-f]{6});`).exec(body)
  if (!match?.[1]) throw new Error(`no ${token} in ${theme}`)
  return match[1]
}

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const c = Number.parseInt(hex.slice(at, at + 2), 16) / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

/* WCAG 2 contrast ratio. */
function contrast(a: string, b: string): number {
  const [hi = 0, lo = 0] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

const PAIRS = [
  {
    name: 'focus ring on the chosen segment',
    front: () => tokenOf('.segmented input:checked:focus-visible + span', 'outline-color'),
    back: () => tokenOf('.segmented input:checked + span', 'background'),
  },
  {
    name: 'outline of the text field',
    front: () => tokenOf('.text-field input', 'border'),
    back: () => tokenOf('.controls', 'background'),
  },
  ...['::-webkit-slider-runnable-track', '::-moz-range-track'].map((track) => ({
    name: `slider track ${track}`,
    front: () => tokenOf(`input[type='range']${track}`, 'background'),
    back: () => tokenOf('.controls', 'background'),
  })),
]

describe.each([':root', ":root[data-theme='dark']"])('control contrast in %s', (theme) => {
  it.each(PAIRS)('is at least 3 to 1 for the $name', ({ front, back }) => {
    const ratio = contrast(colorOf(front(), theme), colorOf(back(), theme))
    expect(ratio).toBeGreaterThanOrEqual(3)
  })
})
