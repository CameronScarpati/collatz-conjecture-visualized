import { describe, expect, it } from 'vitest'
import {
  getTheme,
  initTheme,
  setTheme,
  storedTheme,
  themeStorage,
  toggleTheme,
  watchSystemTheme,
} from './theme.ts'

function fakeRoot() {
  const attrs = new Map<string, string>()
  return {
    getAttribute: (name: string) => attrs.get(name) ?? null,
    setAttribute: (name: string, value: string) => {
      attrs.set(name, value)
    },
  }
}

function fakeStorage() {
  const items = new Map<string, string>()
  return {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => {
      items.set(key, value)
    },
    removeItem: (key: string) => {
      items.delete(key)
    },
  }
}

/* A browser that blocks site data throws a SecurityError on storage access. */
function denied(): never {
  throw new DOMException('The operation is insecure.', 'SecurityError')
}

function deniedStorage() {
  return { getItem: denied, setItem: denied, removeItem: denied }
}

describe('theme', () => {
  it('defaults to light when no data-theme is set', () => {
    expect(getTheme(fakeRoot())).toBe('light')
  })

  it('round-trips the data-theme attribute', () => {
    const root = fakeRoot()
    setTheme('dark', root)
    expect(root.getAttribute('data-theme')).toBe('dark')
    expect(getTheme(root)).toBe('dark')
    setTheme('light', root)
    expect(getTheme(root)).toBe('light')
  })

  it('reads only valid stored themes', () => {
    const storage = fakeStorage()
    expect(storedTheme(storage)).toBeNull()
    storage.setItem('collatz-theme', 'dark')
    expect(storedTheme(storage)).toBe('dark')
    storage.setItem('collatz-theme', 'purple')
    expect(storedTheme(storage)).toBeNull()
  })

  it('toggles and persists while the choice differs from the system theme', () => {
    const root = fakeRoot()
    const storage = fakeStorage()
    expect(toggleTheme(storage, root, 'light')).toBe('dark')
    expect(getTheme(root)).toBe('dark')
    expect(storedTheme(storage)).toBe('dark')
  })

  it('clears the stored choice when a toggle lands on the system theme', () => {
    const root = fakeRoot()
    const storage = fakeStorage()
    expect(toggleTheme(storage, root, 'light')).toBe('dark')
    expect(storedTheme(storage)).toBe('dark')
    expect(toggleTheme(storage, root, 'light')).toBe('light')
    expect(storedTheme(storage)).toBeNull()
  })

  it('follows live system changes only while no choice is stored', () => {
    const root = fakeRoot()
    const storage = fakeStorage()
    let fire: (event: { matches: boolean }) => void = () => {}
    const media = {
      addEventListener: (_type: 'change', listener: (event: { matches: boolean }) => void) => {
        fire = listener
      },
    }
    watchSystemTheme(media, storage, root)
    fire({ matches: true })
    expect(getTheme(root)).toBe('dark')
    storage.setItem('collatz-theme', 'light')
    fire({ matches: true })
    expect(getTheme(root)).toBe('dark')
    fire({ matches: false })
    expect(getTheme(root)).toBe('dark')
  })

  it('reports no storage when reading the storage object throws', () => {
    expect(themeStorage(denied)).toBeNull()
    const storage = fakeStorage()
    expect(themeStorage(() => storage)).toBe(storage)
  })

  it('reads no stored theme when storage is missing or denied', () => {
    expect(storedTheme(null)).toBeNull()
    expect(storedTheme(deniedStorage())).toBeNull()
  })

  it('boots on the stored choice, and on the system theme without storage', () => {
    const storage = fakeStorage()
    storage.setItem('collatz-theme', 'dark')
    const stored = fakeRoot()
    initTheme(storage, stored, 'light')
    expect(getTheme(stored)).toBe('dark')

    const missing = fakeRoot()
    initTheme(null, missing, 'dark')
    expect(missing.getAttribute('data-theme')).toBe('dark')

    const blocked = fakeRoot()
    initTheme(deniedStorage(), blocked, 'dark')
    expect(blocked.getAttribute('data-theme')).toBe('dark')
  })

  it('still toggles when the choice cannot be stored', () => {
    const missing = fakeRoot()
    expect(toggleTheme(null, missing, 'light')).toBe('dark')
    expect(getTheme(missing)).toBe('dark')

    const blocked = fakeRoot()
    expect(toggleTheme(deniedStorage(), blocked, 'light')).toBe('dark')
    expect(getTheme(blocked)).toBe('dark')
    expect(toggleTheme(deniedStorage(), blocked, 'light')).toBe('light')
    expect(getTheme(blocked)).toBe('light')
  })

  it('follows live system changes when storage is missing or denied', () => {
    for (const storage of [null, deniedStorage()]) {
      const root = fakeRoot()
      let fire: (event: { matches: boolean }) => void = () => {}
      const media = {
        addEventListener: (_type: 'change', listener: (event: { matches: boolean }) => void) => {
          fire = listener
        },
      }
      watchSystemTheme(media, storage, root)
      fire({ matches: true })
      expect(getTheme(root)).toBe('dark')
      fire({ matches: false })
      expect(getTheme(root)).toBe('light')
    }
  })
})
