import { describe, expect, it } from 'vitest'
import { familyLabel, filterChips, matchSummary, setFilterField } from './similar-filter'

describe('setFilterField', () => {
  it('sets a trimmed value and removes a blank one without touching the rest', () => {
    expect(setFilterField({ family: 'woods' }, 'note', ' vanilla ')).toEqual({
      family: 'woods',
      note: 'vanilla',
    })
    expect(setFilterField({ family: 'woods', note: 'vanilla' }, 'note', '  ')).toEqual({
      family: 'woods',
    })
  })
})

describe('filterChips', () => {
  it('lists set fields in filter order, with the family by its label', () => {
    expect(filterChips({ note: 'vanilla', family: 'whiteflower', concentration: 'EDP' })).toEqual([
      { key: 'family', label: 'family: Floral' },
      { key: 'note', label: 'note: vanilla' },
      { key: 'concentration', label: 'concentration: EDP' },
    ])
    expect(filterChips({})).toEqual([])
  })
})

describe('familyLabel', () => {
  it('falls back to the raw id for an unknown or prototype-key family', () => {
    expect(familyLabel('woods')).toBe('Woods')
    expect(familyLabel('mystery')).toBe('mystery')
    expect(familyLabel('constructor')).toBe('constructor')
  })
})

describe('matchSummary', () => {
  it('says nothing without a filter', () => {
    expect(matchSummary(false, 780, 10)).toBeNull()
  })
  it('counts matches and says when only the top ones are shown', () => {
    expect(matchSummary(true, 42, 10)).toBe('42 perfumes match · top 10 shown')
    expect(matchSummary(true, 3, 3)).toBe('3 perfumes match')
    expect(matchSummary(true, 1, 1)).toBe('1 perfume matches')
    expect(matchSummary(true, 0, 0)).toBe('nothing in the catalogue matches these filters')
  })
})
