import { describe, expect, it } from 'vitest'
import { MAX_FILTER_LENGTH, parseFilter } from './filters'

describe('parseFilter', () => {
  it('keeps the four filter keys, trimmed, and drops empty ones', () => {
    expect(
      parseFilter({ base: 'aventus-creed', family: ' woods ', accord: '', note: 'Vanilla', concentration: undefined }),
    ).toEqual({ ok: true, filter: { family: 'woods', note: 'Vanilla' } })
  })

  it('rejects an overlong value with the key in the message', () => {
    const parsed = parseFilter({ note: 'x'.repeat(MAX_FILTER_LENGTH + 1) })
    expect(parsed).toEqual({ ok: false, error: `note is longer than ${MAX_FILTER_LENGTH} characters` })
  })
})
