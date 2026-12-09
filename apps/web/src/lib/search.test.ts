import { describe, expect, it } from 'vitest'
import { moveHighlight, nameSearchPath } from '@/lib/search'

describe('nameSearchPath', () => {
  it('asks nothing for blank text and no family', () => {
    expect(nameSearchPath({ q: '   ', limit: 8 })).toBeNull()
  })

  it('trims and encodes the text', () => {
    expect(nameSearchPath({ q: ' eau & co ', limit: 8 })).toBe('/search/names?q=eau+%26+co&limit=8')
  })

  it('sends a family on its own or with text', () => {
    expect(nameSearchPath({ q: '', family: 'woods', limit: 50 })).toBe(
      '/search/names?family=woods&limit=50',
    )
    expect(nameSearchPath({ q: 'creed', family: 'woods', limit: 50 })).toBe(
      '/search/names?q=creed&family=woods&limit=50',
    )
  })
})

describe('moveHighlight', () => {
  it('starts at the first row going down and the last going up', () => {
    expect(moveHighlight(-1, 3, 'ArrowDown')).toBe(0)
    expect(moveHighlight(-1, 3, 'ArrowUp')).toBe(2)
  })

  it('wraps at both ends', () => {
    expect(moveHighlight(2, 3, 'ArrowDown')).toBe(0)
    expect(moveHighlight(0, 3, 'ArrowUp')).toBe(2)
  })

  it('has nothing to highlight in an empty list', () => {
    expect(moveHighlight(0, 0, 'ArrowDown')).toBe(-1)
  })
})

describe('textParam', () => {
  it('keeps all-digit names the router parsed as numbers', async () => {
    const { textParam } = await import('@/routes/search')
    expect(textParam(212)).toBe('212')
    expect(textParam('  santal ')).toBe('santal')
    expect(textParam('')).toBeUndefined()
    expect(textParam({ q: 1 })).toBeUndefined()
    expect(textParam('a'.repeat(150))).toHaveLength(100)
  })
})
