import { describe, expect, it } from 'vitest'
import { NOTE_ACCORD_MAP } from '../src/accords'
import { VIBE_ACCORDS } from '../src/vibes'

const ENGINE_ACCORDS = new Set(
  Object.values(NOTE_ACCORD_MAP).flatMap((links) => links.map((link) => link.accord)),
)

describe('VIBE_ACCORDS', () => {
  it('points every vibe at engine accord tokens only, without repeats', () => {
    for (const [vibe, accords] of Object.entries(VIBE_ACCORDS)) {
      expect(accords.length, vibe).toBeGreaterThan(0)
      expect(new Set(accords).size, vibe).toBe(accords.length)
      for (const accord of accords) expect(ENGINE_ACCORDS, `${vibe} → ${accord}`).toContain(accord)
    }
  })

  it('keys vibes as single lowercase words, the form the parser looks up', () => {
    for (const vibe of Object.keys(VIBE_ACCORDS)) expect(vibe).toMatch(/^[a-z]+$/)
  })
})
