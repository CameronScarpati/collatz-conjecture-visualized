import { motion } from 'motion/react'
import {
  LABEL_BELOW,
  LABEL_MAX_LEVEL,
  TREE_BOUNDS,
  TREE_PRESETS,
  sameConfig,
  type TreeConfig,
} from '../config.ts'
import { PauseButton } from './PauseButton.tsx'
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

interface TreeControlsProps {
  config: TreeConfig
  paused: boolean
  done: boolean
  onChange: (patch: Partial<TreeConfig>) => void
  onPreset: (config: TreeConfig) => void
  onPause: (paused: boolean) => void
  onRestart: () => void
  onFinish: () => void
}

export function TreeControls({
  config,
  paused,
  done,
  onChange,
  onPreset,
  onPause,
  onRestart,
  onFinish,
}: TreeControlsProps) {
  /* With reduced motion the finished picture is drawn at once, so there is
     nothing to pause, replay or speed up. */
  const reduced = useReducedMotion()

  return (
    <motion.form
      className="controls"
      onSubmit={(event) => event.preventDefault()}
      variants={railVariants}
      initial={reduced ? false : 'hidden'}
      animate="show"
    >
      <motion.fieldset className="segmented-group" variants={itemVariants}>
        <legend>Shapes</legend>
        <div className="preset-row">
          {TREE_PRESETS.map((preset) => {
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

      <motion.label className="control" htmlFor="tree-even-angle" variants={itemVariants}>
        <span className="control-line">
          Doubling bend
          <output>{config.evenAngleDeg.toFixed(1)}&deg;</output>
        </span>
        <input
          id="tree-even-angle"
          type="range"
          min={TREE_BOUNDS.evenAngleDeg.min}
          max={TREE_BOUNDS.evenAngleDeg.max}
          step={TREE_BOUNDS.evenAngleDeg.step}
          value={config.evenAngleDeg}
          onChange={(event) => onChange({ evenAngleDeg: Number(event.target.value) })}
        />
      </motion.label>

      <motion.label className="control" htmlFor="tree-odd-angle" variants={itemVariants}>
        <span className="control-line">
          Odd branch bend
          <output>{config.oddAngleDeg.toFixed(1)}&deg;</output>
        </span>
        <input
          id="tree-odd-angle"
          type="range"
          min={TREE_BOUNDS.oddAngleDeg.min}
          max={TREE_BOUNDS.oddAngleDeg.max}
          step={TREE_BOUNDS.oddAngleDeg.step}
          value={config.oddAngleDeg}
          onChange={(event) => onChange({ oddAngleDeg: Number(event.target.value) })}
        />
      </motion.label>

      <motion.label className="control" htmlFor="tree-depth" variants={itemVariants}>
        <span className="control-line">
          Depth
          <output>{config.maxDepth} levels</output>
        </span>
        <input
          id="tree-depth"
          type="range"
          min={TREE_BOUNDS.maxDepth.min}
          max={TREE_BOUNDS.maxDepth.max}
          step={TREE_BOUNDS.maxDepth.step}
          value={config.maxDepth}
          onChange={(event) => onChange({ maxDepth: Number(event.target.value) })}
        />
      </motion.label>

      <motion.label className="control" htmlFor="tree-speed" variants={itemVariants}>
        <span className="control-line">
          Growth speed
          <output>{config.levelsPerSecond} levels/s</output>
        </span>
        <input
          id="tree-speed"
          type="range"
          min={TREE_BOUNDS.levelsPerSecond.min}
          max={TREE_BOUNDS.levelsPerSecond.max}
          step={TREE_BOUNDS.levelsPerSecond.step}
          value={config.levelsPerSecond}
          disabled={reduced}
          onChange={(event) => onChange({ levelsPerSecond: Number(event.target.value) })}
        />
      </motion.label>

      <motion.label className="check-field" variants={itemVariants}>
        <input
          type="checkbox"
          checked={config.labelSmall}
          onChange={(event) => onChange({ labelSmall: event.target.checked })}
        />
        Label numbers below {LABEL_BELOW}, down to level {LABEL_MAX_LEVEL}, where there is room
      </motion.label>

      {/* aria-disabled rather than disabled: a button that disables itself
          on press would drop the keyboard focus. */}
      <motion.div className="control-row" variants={itemVariants}>
        <PauseButton paused={paused} disabled={reduced} onChange={onPause} />
        <button type="button" disabled={reduced} onClick={onRestart}>
          Regrow
        </button>
        <button type="button" aria-disabled={done} onClick={done ? undefined : onFinish}>
          Finish
        </button>
      </motion.div>
    </motion.form>
  )
}
