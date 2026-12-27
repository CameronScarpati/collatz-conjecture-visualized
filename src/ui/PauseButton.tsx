import { useRef } from 'react'

interface PauseButtonProps {
  paused: boolean
  disabled: boolean
  onChange: (paused: boolean) => void
}

/*
 * A press does what the button says when it begins. The same press takes the
 * focus out of a text field, which can start a new run and so change the word
 * before the click arrives.
 */
export function PauseButton({ paused, disabled, onChange }: PauseButtonProps) {
  const pressed = useRef(paused)

  return (
    <button
      type="button"
      className="pause-button"
      disabled={disabled}
      onMouseDown={() => {
        pressed.current = paused
      }}
      onClick={(event) => {
        /* A click from the keyboard has detail 0: no press belongs to it. */
        onChange(!(event.detail === 0 ? paused : pressed.current))
      }}
    >
      {paused ? 'Resume' : 'Pause'}
    </button>
  )
}
