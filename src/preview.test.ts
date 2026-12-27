import { expect, it } from 'vitest'
import page from '../index.html?raw'

it('gives the preview picture its full address', () => {
  const pictures = [...page.matchAll(/(?:og|twitter):image" content="([^"]*)"/g)]
  expect(pictures).toHaveLength(2)
  for (const [, address] of pictures) expect(address).toMatch(/^https:\/\//)
})
