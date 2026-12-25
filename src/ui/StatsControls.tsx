import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { STATS_STOPS, type StatsConfig } from '../config.ts'
import { formatInt } from '../math/format.ts'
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

interface StatsControlsProps {
  config: StatsConfig
  onChange: (patch: Partial<StatsConfig>) => void
}

export function StatsControls({ config, onChange }: StatsControlsProps) {
  const [stopIndex, setStopIndex] = useState(() =>
    Math.max(0, STATS_STOPS.indexOf(config.maxN)),
  )
  const maxN = STATS_STOPS[stopIndex]
  const onChangeRef = useRef(onChange)
  const maxNRef = useRef(maxN)
  const reduced = useReducedMotion()

  useEffect(() => {
    onChangeRef.current = onChange
    maxNRef.current = maxN
  })

  /* Debounced commit: dragging across stops restarts the computation only
     once the slider settles for a moment. */
  useEffect(() => {
    if (maxN === undefined) return
    const id = window.setTimeout(() => {
      onChangeRef.current({ maxN })
    }, 250)
    return () => window.clearTimeout(id)
  }, [maxN])

  /* Leaving the view inside that moment still commits the latest value. */
  useEffect(
    () => () => {
      if (maxNRef.current !== undefined) onChangeRef.current({ maxN: maxNRef.current })
    },
    [],
  )

  return (
    <motion.form
      className="controls"
      onSubmit={(event) => event.preventDefault()}
      variants={railVariants}
      initial={reduced ? false : 'hidden'}
      animate="show"
    >
      <motion.label className="control" htmlFor="stats-max-n" variants={itemVariants}>
        <span className="control-line">
          Starts to compute
          <output>{maxN === undefined ? null : formatInt(maxN)}</output>
        </span>
        <input
          id="stats-max-n"
          type="range"
          min={0}
          max={STATS_STOPS.length - 1}
          step={1}
          value={stopIndex}
          aria-valuetext={maxN === undefined ? undefined : formatInt(maxN)}
          onChange={(event) => setStopIndex(Number(event.target.value))}
        />
      </motion.label>
      <motion.p className="field-note" variants={itemVariants}>
        {reduced ? (
          <>
            With reduced motion on, the sweep is computed in one pass, so the
            scatter appears finished with the record setters ringed.
          </>
        ) : (
          <>
            At the larger limits the sweep spreads across animation frames, so
            the scatter fills in as it runs, and the record setters are ringed
            once it finishes.
          </>
        )}
      </motion.p>
    </motion.form>
  )
}
