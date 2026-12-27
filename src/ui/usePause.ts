import { useState, type Dispatch, type SetStateAction } from 'react'

/*
 * A pause belongs to the run on the chart. When the key changes, that run is
 * gone and the new one plays: held at its start it would be an empty chart.
 */
export function usePause(runKey: string): [boolean, Dispatch<SetStateAction<boolean>>] {
  const [paused, setPaused] = useState(false)
  const [run, setRun] = useState(runKey)

  /* React renders again with these before the page is updated. */
  if (run !== runKey) {
    setRun(runKey)
    setPaused(false)
  }

  return [paused, setPaused]
}
