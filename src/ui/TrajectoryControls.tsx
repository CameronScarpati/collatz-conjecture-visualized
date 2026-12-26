import { useState } from 'react'
import { motion } from 'motion/react'
import {
  MAX_LIST_STARTS,
  MAX_RANGE_N,
  RANGE_N_MIN,
  SPEED_STOPS,
  TRAJECTORY_PRESETS,
  sameConfig,
  type TrajectoryConfig,
} from '../config.ts'
import { parseStarts } from '../math/collatz.ts'
import { useReducedMotion } from './useReducedMotion.ts'

const EASE_OUT = [0.22, 1, 0.36, 1] as const

const railVariants = {
  hidden: {},
  show: { transition: { staggerChildren: 0.04 } },
}

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.22, ease: EASE_OUT } },
}

interface StartsFieldProps {
  starts: number[]
  onCommit: (starts: number[]) => void
}

/*
 * Uncommitted text lives here; the parent remounts the field via key on
 * every preset, and only then, so a preset clears rejected text while a
 * commit keeps the keyboard focus.
 */
function StartsField({ starts, onCommit }: StartsFieldProps) {
  const [text, setText] = useState(() => starts.join(', '))
  const [error, setError] = useState<string | null>(null)

  const commit = () => {
    const parsed = parseStarts(text, MAX_LIST_STARTS)
    if ('error' in parsed) {
      setError(parsed.error)
      return
    }
    setError(null)
    setText(parsed.starts.join(', '))
    onCommit(parsed.starts)
  }

  return (
    <>
      <label className="text-field">
        <span>Starts, up to {MAX_LIST_STARTS}, separated by commas</span>
        <input
          type="text"
          inputMode="numeric"
          value={text}
          onChange={(event) => setText(event.target.value)}
          onBlur={commit}
          onKeyDown={(event) => {
            if (event.key === 'Enter') commit()
          }}
        />
      </label>
      {/* Always present, with its height reserved, so a message never moves
          the controls below while one of them is being pressed. */}
      <p className="field-error" role="status">
        {error}
      </p>
    </>
  )
}

interface TrajectoryControlsProps {
  config: TrajectoryConfig
  /* Raised on every preset to reset the starts field. */
  presetCount: number
  paused: boolean
  done: boolean
  onChange: (patch: Partial<TrajectoryConfig>) => void
  onPreset: (config: TrajectoryConfig) => void
  onTogglePause: () => void
  onRestart: () => void
  onFinish: () => void
}

export function TrajectoryControls({
  config,
  presetCount,
  paused,
  done,
  onChange,
  onPreset,
  onTogglePause,
  onRestart,
  onFinish,
}: TrajectoryControlsProps) {
  /* With reduced motion the finished picture is drawn at once, so there is
     nothing to pause, replay or speed up. */
  const reduced = useReducedMotion()
  const speedIndex = SPEED_STOPS.indexOf(config.stepsPerSecond)

  return (
    <motion.form
      className="controls"
      onSubmit={(event) => event.preventDefault()}
      variants={railVariants}
      initial={reduced ? false : 'hidden'}
      animate="show"
    >
      <motion.fieldset className="segmented-group" variants={itemVariants}>
        <legend>Story presets</legend>
        <div className="preset-row">
          {TRAJECTORY_PRESETS.map((preset) => {
            const active = sameConfig(config, preset.config)
            return (
              <button
                key={preset.label}
                type="button"
                className={active ? 'preset preset-active' : 'preset'}
                aria-pressed={active}
                title={preset.note}
                onClick={() => onPreset(preset.config)}
              >
                {preset.label}
              </button>
            )
          })}
        </div>
      </motion.fieldset>

      <motion.fieldset className="segmented-group" variants={itemVariants}>
        <legend>Starting numbers</legend>
        <div className="segmented">
          <label>
            <input
              type="radio"
              name="trajectory-mode"
              checked={config.mode === 'list'}
              onChange={() => onChange({ mode: 'list' })}
            />
            <span>Chosen starts</span>
          </label>
          <label>
            <input
              type="radio"
              name="trajectory-mode"
              checked={config.mode === 'range'}
              onChange={() => onChange({ mode: 'range' })}
            />
            <span>Every start up to N</span>
          </label>
        </div>
      </motion.fieldset>

      {config.mode === 'list' ? (
        <motion.div className="control" variants={itemVariants}>
          <StartsField
            key={presetCount}
            starts={config.starts}
            onCommit={(starts) => onChange({ starts })}
          />
        </motion.div>
      ) : (
        <motion.label className="control" htmlFor="trajectory-range-n" variants={itemVariants}>
          <span className="control-line">
            N
            <output>{config.rangeN.toLocaleString('en-US')}</output>
          </span>
          <input
            id="trajectory-range-n"
            type="range"
            min={RANGE_N_MIN}
            max={MAX_RANGE_N}
            step={10}
            value={config.rangeN}
            onChange={(event) => onChange({ rangeN: Number(event.target.value) })}
          />
        </motion.label>
      )}

      <motion.fieldset className="segmented-group" variants={itemVariants}>
        <legend>Vertical axis</legend>
        <div className="segmented">
          <label>
            <input
              type="radio"
              name="trajectory-ymode"
              checked={config.yMode === 'log2'}
              onChange={() => onChange({ yMode: 'log2' })}
            />
            <span>Log base 2</span>
          </label>
          <label>
            <input
              type="radio"
              name="trajectory-ymode"
              checked={config.yMode === 'linear'}
              onChange={() => onChange({ yMode: 'linear' })}
            />
            <span>Linear</span>
          </label>
        </div>
      </motion.fieldset>

      <motion.label className="control" htmlFor="trajectory-speed" variants={itemVariants}>
        <span className="control-line">
          Speed
          <output>{config.stepsPerSecond} steps/s</output>
        </span>
        <input
          id="trajectory-speed"
          type="range"
          min={0}
          max={SPEED_STOPS.length - 1}
          step={1}
          value={speedIndex === -1 ? 2 : speedIndex}
          aria-valuetext={`${config.stepsPerSecond} steps per second`}
          disabled={reduced}
          onChange={(event) => {
            const stepsPerSecond = SPEED_STOPS[Number(event.target.value)]
            if (stepsPerSecond !== undefined) onChange({ stepsPerSecond })
          }}
        />
      </motion.label>

      {/* aria-disabled rather than disabled: a button that disables itself
          on press would drop the keyboard focus. */}
      <motion.div className="control-row" variants={itemVariants}>
        <button type="button" disabled={reduced} onClick={onTogglePause}>
          {paused ? 'Resume' : 'Pause'}
        </button>
        <button type="button" disabled={reduced} onClick={onRestart}>
          Restart
        </button>
        <button type="button" aria-disabled={done} onClick={done ? undefined : onFinish}>
          Finish
        </button>
      </motion.div>
    </motion.form>
  )
}
