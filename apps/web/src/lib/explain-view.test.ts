import type { MatchExplanation } from '@fde/domain'
import { describe, expect, it } from 'vitest'
import {
  accordChips,
  dataNoteLines,
  diffChips,
  dimBars,
  noteShareChips,
  sharedSummary,
} from './explain-view'

const explanation = (over: Partial<MatchExplanation> = {}): MatchExplanation => ({
  shares: {
    notes: [
      { name: 'birch', share: 0.183 },
      { name: 'musk', share: 0.004 },
    ],
    accords: ['fruity', 'woody'],
    noteShare: 0.221,
    accordShare: 0.4,
  },
  differs: {
    dims: [
      { axis: 'freshWarm', delta: 0.4, label: 'warmer' },
      { axis: 'cleanSensual', delta: -1.6, label: 'cleaner' },
    ],
    adds: [{ kind: 'accord', name: 'leather' }],
    lacks: [{ kind: 'note', name: 'aldehydes' }],
  },
  dataNotes: [],
  ...over,
})

describe('noteShareChips / accordChips', () => {
  it('rounds note shares to whole percent and drops notes that round to 0%', () => {
    expect(noteShareChips(explanation())).toEqual([{ key: 'birch', label: 'birch', percent: 18 }])
  })
  it('labels shared accords as accords', () => {
    expect(accordChips(explanation())).toEqual(['fruity accord', 'woody accord'])
  })
})

describe('sharedSummary', () => {
  it('splits the shared part of the match into notes and accords', () => {
    expect(sharedSummary(explanation())).toBe('shared notes 22% · shared accords 40% of the match')
  })
  it('leaves out a part that rounds to 0%, and says nothing when nothing is shared', () => {
    const shares = { notes: [], accords: ['woody'], noteShare: 0, accordShare: 0.1 }
    expect(sharedSummary(explanation({ shares }))).toBe('shared accords 10% of the match')
    const none = { notes: [], accords: [], noteShare: 0.001, accordShare: 0 }
    expect(sharedSummary(explanation({ shares: none }))).toBeNull()
  })
})

describe('dimBars', () => {
  it('signs the bar toward the high end and caps it at one axis unit', () => {
    expect(dimBars(explanation())).toEqual([
      { key: 'freshWarm', low: 'fresh', high: 'warm', text: 'warmer +0.40', percent: 40 },
      {
        key: 'cleanSensual',
        low: 'clean',
        high: 'sensual',
        text: 'cleaner −1.60',
        percent: -100,
      },
    ])
  })
})

describe('diffChips', () => {
  it('marks what the neighbour adds with + and what it lacks with −', () => {
    expect(diffChips(explanation())).toEqual([
      { key: '+accord:leather', text: '+ leather accord', title: 'adds leather accord' },
      { key: '−note:aldehydes', text: '− aldehydes', title: 'lacks aldehydes' },
    ])
  })
})

describe('dataNoteLines', () => {
  it('names whose data is thin', () => {
    const e = explanation({
      dataNotes: [
        { side: 'base', reason: 'few-notes', noteCount: 1 },
        { side: 'candidate', reason: 'few-notes', noteCount: 3 },
        { side: 'candidate', reason: 'no-accords', noteCount: 3 },
        { side: 'base', reason: 'no-notes', noteCount: 0 },
      ],
    })
    expect(dataNoteLines(e, { base: 'Aventus', candidate: 'Explorer' })).toEqual([
      'Aventus: only 1 note listed',
      'Explorer: only 3 notes listed',
      'Explorer: no accord data',
      'Aventus: no notes listed',
    ])
  })
})
