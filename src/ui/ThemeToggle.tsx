import { useSyncExternalStore } from 'react'
import { getTheme, toggleTheme } from '../theme/theme.ts'

/* data-theme on the root is the one record of the theme in effect, so the
   button also follows a change that did not come from a click on it. */
function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  })
  return () => observer.disconnect()
}

export function ThemeToggle() {
  const dark = useSyncExternalStore(subscribe, () => getTheme()) === 'dark'
  return (
    <button type="button" className="theme-toggle" onClick={() => toggleTheme()}>
      {dark ? 'Light mode' : 'Dark mode'}
    </button>
  )
}
