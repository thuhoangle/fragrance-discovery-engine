import { describe, expect, it } from 'vitest'
import { MAX_FILTER_LENGTH } from '@fde/domain'
import { parseFilter } from './filters'

describe('parseFilter', () => {
  it('keeps the four filter keys, trimmed, and drops empty ones', () => {
    const query = {
      base: 'aventus-creed',
      family: ' woods ',
      accord: '',
      note: 'Vanilla',
      concentration: undefined,
    }
    expect(parseFilter(query)).toEqual({ ok: true, filter: { family: 'woods', note: 'Vanilla' } })
  })

  it('rejects an overlong value with the key in the message', () => {
    const parsed = parseFilter({ note: 'x'.repeat(MAX_FILTER_LENGTH + 1) })
    const error = `note is longer than ${MAX_FILTER_LENGTH} characters`
    expect(parsed).toEqual({ ok: false, error })
  })
})
