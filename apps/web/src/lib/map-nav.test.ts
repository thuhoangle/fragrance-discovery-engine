import { describe, expect, it } from 'vitest'
import { buildIndex, nextInDirection, pointAt, pointsInCircle, pointsInRect, type Spot } from './map-nav'

const named = (id: string, x: number, y: number) => ({ id, x, y })

describe('pointAt / pointsInRect / pointsInCircle', () => {
  const points = [named('a', 0, 0), named('b', 10, 0), named('c', 10, 10), named('d', 50, 50)]
  const index = buildIndex(points)

  it('finds the nearest point within the radius, nothing beyond it', () => {
    expect(pointAt(index, 9, 1, 3)?.id).toBe('b')
    expect(pointAt(index, 30, 30, 3)).toBeUndefined()
  })

  it('returns the points inside a rectangle given by any two corners, edges included', () => {
    const ids = (found: { id: string }[]) => found.map((p) => p.id).sort()
    expect(ids(pointsInRect(index, { x: 12, y: 12 }, { x: -1, y: -1 }))).toEqual(['a', 'b', 'c'])
    expect(ids(pointsInRect(index, { x: 10, y: 0 }, { x: 10, y: 10 }))).toEqual(['b', 'c'])
    expect(pointsInRect(index, { x: 20, y: 20 }, { x: 40, y: 40 })).toEqual([])
  })

  it('returns the points inside a circle, nearest first', () => {
    expect(pointsInCircle(index, { x: 9, y: 9 }, 10).map((p) => p.id)).toEqual(['c', 'b'])
  })

  it('keeps points stacked on one spot', () => {
    const stacked = buildIndex([named('x', 5, 5), named('y', 5, 5)])
    expect(pointsInCircle(stacked, { x: 5, y: 5 }, 1)).toHaveLength(2)
  })
})

describe('nextInDirection', () => {
  //   a . b
  //   . o .
  //   c . d      o in the middle, e far right on o's row
  const grid: Spot[] = [
    { x: 0, y: 0 },
    { x: 20, y: 0 },
    { x: 0, y: 20 },
    { x: 20, y: 20 },
    { x: 10, y: 10 },
    { x: 60, y: 10 },
  ]

  it('prefers a far point straight ahead over a near one off to the side', () => {
    expect(nextInDirection([{ x: 0, y: 0 }, { x: 10, y: 8 }, { x: 25, y: 0 }], 0, 'right')).toBe(2)
  })

  it('moves to the cheapest point ahead in each direction', () => {
    expect(nextInDirection(grid, 4, 'up')).toBe(0)
    expect(nextInDirection(grid, 4, 'down')).toBe(2)
    expect(nextInDirection(grid, 4, 'left')).toBe(0)
    expect(nextInDirection(grid, 4, 'right')).toBe(1)
  })

  it('returns null at the edge and for an unknown start', () => {
    expect(nextInDirection(grid, 5, 'right')).toBeNull()
    expect(nextInDirection(grid, 99, 'right')).toBeNull()
  })

  it('steps through points stacked on one spot in array order, then leaves the stack', () => {
    const stack: Spot[] = [{ x: 0, y: 0 }, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 5, y: 5 }, { x: 9, y: 5 }]
    expect(nextInDirection(stack, 1, 'right')).toBe(2)
    expect(nextInDirection(stack, 2, 'right')).toBe(3)
    expect(nextInDirection(stack, 3, 'right')).toBe(4)
    expect(nextInDirection(stack, 3, 'left')).toBe(2)
    expect(nextInDirection(stack, 1, 'left')).toBe(0)
  })

  it('reaches every point from any start by arrows alone', () => {
    const pts: Spot[] = Array.from({ length: 40 }, (_, i) => ({ x: (i * 37) % 23, y: (i * 11) % 7 }))
    const seen = new Set([0])
    const queue = [0]
    while (queue.length > 0) {
      const at = queue.shift() as number
      for (const dir of ['left', 'right', 'up', 'down'] as const) {
        const next = nextInDirection(pts, at, dir)
        if (next !== null && !seen.has(next)) {
          seen.add(next)
          queue.push(next)
        }
      }
    }
    expect(seen.size).toBe(pts.length)
  })
})
