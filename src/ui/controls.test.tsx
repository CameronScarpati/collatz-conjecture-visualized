import type { ReactElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_STATS,
  DEFAULT_TRAJECTORY,
  DEFAULT_TREE,
  type TrajectoryConfig,
} from '../config.ts'
import { StatsControls } from './StatsControls.tsx'
import { TrajectoryControls } from './TrajectoryControls.tsx'
import { TreeControls } from './TreeControls.tsx'
import { useReducedMotion } from './useReducedMotion.ts'

vi.mock('./useReducedMotion.ts', () => ({ useReducedMotion: vi.fn(() => false) }))

beforeEach(() => {
  vi.mocked(useReducedMotion).mockReturnValue(false)
})

const noop = () => {}
const runProps = { paused: false, onTogglePause: noop, onRestart: noop, onFinish: noop }

function trajectoryPanel(patch: Partial<TrajectoryConfig> = {}, done = false): ReactElement {
  return (
    <TrajectoryControls
      {...runProps}
      config={{ ...DEFAULT_TRAJECTORY, ...patch }}
      presetCount={0}
      done={done}
      onChange={noop}
      onPreset={noop}
    />
  )
}

function treePanel(done = false): ReactElement {
  return (
    <TreeControls
      {...runProps}
      config={DEFAULT_TREE}
      done={done}
      onChange={noop}
      onPreset={noop}
    />
  )
}

const statsPanel = <StatsControls config={DEFAULT_STATS} onChange={noop} />

function sliders(html: string): string[] {
  return html.match(/<input[^>]*type="range"[^>]*>/g) ?? []
}

describe('sliders', () => {
  it.each([
    ['trajectory list', trajectoryPanel(), 1],
    ['trajectory range', trajectoryPanel({ mode: 'range' }), 2],
    ['tree', treePanel(), 4],
    ['statistics', statsPanel, 1],
  ])('each have a label of their own in the %s panel', (_name, panel, count) => {
    const html = renderToStaticMarkup(panel)
    const ids = sliders(html).map((input) => /\sid="([^"]+)"/.exec(input)?.[1])
    expect(ids).toHaveLength(count)
    expect(new Set(ids).size).toBe(count)
    for (const id of ids) expect(html).toMatch(new RegExp(`<label[^>]*\\sfor="${id}"`))
  })

  it('say the chosen value where the raw value is a list position', () => {
    expect(renderToStaticMarkup(trajectoryPanel())).toContain(
      'aria-valuetext="10 steps per second"',
    )
    expect(renderToStaticMarkup(statsPanel)).toContain('aria-valuetext="100,000"')
  })
})

describe('preset buttons', () => {
  it.each([
    ['trajectory', trajectoryPanel(), 'The famous 27'],
    ['tree', treePanel(), 'Classic coral'],
  ])('mark exactly the default as pressed in the %s panel', (_name, panel, label) => {
    const pressed = renderToStaticMarkup(panel).match(
      /<button[^>]*aria-pressed="true"[^>]*>[^<]*/g,
    )
    expect(pressed).toHaveLength(1)
    expect(pressed?.[0]).toContain(label)
  })
})

describe('the Finish button', () => {
  it.each([
    ['trajectory', trajectoryPanel({}, true)],
    ['tree', treePanel(true)],
  ])('stays focusable once the %s run is done', (_name, panel) => {
    const finish = /<button[^>]*>Finish/.exec(renderToStaticMarkup(panel))?.[0]
    expect(finish).toContain('aria-disabled="true"')
    expect(finish).not.toMatch(/\sdisabled/)
  })
})

describe('the starts field', () => {
  it('keeps the line for its message in place while there is none', () => {
    expect(renderToStaticMarkup(trajectoryPanel())).toMatch(
      /<p class="field-error" role="status"><\/p>/,
    )
  })
})

describe('controls of the animation', () => {
  const disabled = (panel: ReactElement) =>
    [
      ...renderToStaticMarkup(panel).matchAll(
        /<input[^>]*\sdisabled=""[^>]*\sid="([^"]+)"|<input[^>]*\sid="([^"]+)"[^>]*\sdisabled=""|<button[^>]*\sdisabled=""[^>]*>([^<]*)/g,
      ),
    ].map((match) => match[1] ?? match[2] ?? match[3])

  it.each([
    ['trajectory', trajectoryPanel, ['trajectory-speed', 'Pause', 'Restart']],
    ['tree', treePanel, ['tree-speed', 'Pause', 'Regrow']],
  ])('are off in the %s panel only with reduced motion', (_name, panel, names) => {
    expect(disabled(panel())).toEqual([])
    vi.mocked(useReducedMotion).mockReturnValue(true)
    expect(disabled(panel())).toEqual(names)
  })
})
