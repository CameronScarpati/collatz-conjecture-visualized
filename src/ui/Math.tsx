import { memo } from 'react'
import { BlockMath, InlineMath } from 'react-katex'

/* Thin wrappers so the rest of the UI never imports the KaTeX bindings
   directly. JSX attribute strings pass TeX backslashes through raw. The
   readouts re-render each view several times a second, and KaTeX would
   replace its markup every time, which resets the scroll position of a
   wide formula and drops a text selection; memo leaves it in place. */

interface MathProps {
  tex: string
}

export const MathBlock = memo(function MathBlock({ tex }: MathProps) {
  return <BlockMath math={tex} />
})

export const MathInline = memo(function MathInline({ tex }: MathProps) {
  return <InlineMath math={tex} />
})
