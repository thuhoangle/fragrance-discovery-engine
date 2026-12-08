import { quadtree, type Quadtree } from 'd3-quadtree'

export interface Spot {
  x: number
  y: number
}

export type Direction = 'left' | 'right' | 'up' | 'down'

export type MapIndex<T extends Spot> = Quadtree<T>

export function buildIndex<T extends Spot>(points: readonly T[]): MapIndex<T> {
  return quadtree<T>()
    .x((p) => p.x)
    .y((p) => p.y)
    .addAll([...points])
}

/** The point closest to (x, y), if one lies within `radius`. */
export function pointAt<T extends Spot>(
  index: MapIndex<T>,
  x: number,
  y: number,
  radius: number,
): T | undefined {
  return index.find(x, y, radius)
}

/** Every point in the rectangle spanned by two corners, in index order of discovery. */
export function pointsInRect<T extends Spot>(index: MapIndex<T>, a: Spot, b: Spot): T[] {
  const [x0, x1] = a.x <= b.x ? [a.x, b.x] : [b.x, a.x]
  const [y0, y1] = a.y <= b.y ? [a.y, b.y] : [b.y, a.y]
  const found: T[] = []
  index.visit((node, nx0, ny0, nx1, ny1) => {
    if (!node.length) {
      for (let leaf: typeof node | undefined = node; leaf; leaf = leaf.next) {
        const { x, y } = leaf.data
        if (x >= x0 && x <= x1 && y >= y0 && y <= y1) found.push(leaf.data)
      }
    }
    return nx0 > x1 || nx1 < x0 || ny0 > y1 || ny1 < y0
  })
  return found
}

/** Every point within `radius` of (cx, cy), nearest first. */
export function pointsInCircle<T extends Spot>(
  index: MapIndex<T>,
  center: Spot,
  radius: number,
): T[] {
  const box = pointsInRect(
    index,
    { x: center.x - radius, y: center.y - radius },
    { x: center.x + radius, y: center.y + radius },
  )
  const dist = (p: T) => Math.hypot(p.x - center.x, p.y - center.y)
  return box.filter((p) => dist(p) <= radius).sort((p, q) => dist(p) - dist(q))
}

const AXIS: Record<Direction, { dx: number; dy: number }> = {
  right: { dx: 1, dy: 0 },
  left: { dx: -1, dy: 0 },
  down: { dx: 0, dy: 1 },
  up: { dx: 0, dy: -1 },
}

/** Sideways drift costs twice as much as forward distance, so arrows feel straight. */
const ACROSS_PENALTY = 2

/**
 * The index of the point an arrow key moves to from `points[from]`: the best
 * point ahead of it, weighing distance ahead against sideways drift. Points
 * stacked on the same spot are visited in array order (right/down step
 * forward, left/up step back), so every point is reachable. Null at an edge.
 */
export function nextInDirection(
  points: readonly Spot[],
  from: number,
  direction: Direction,
): number | null {
  const origin = points[from]
  if (!origin) return null
  const { dx, dy } = AXIS[direction]
  const forward = dx + dy > 0
  let best: number | null = null
  let bestCost = Infinity
  points.forEach((p, i) => {
    if (i === from) return
    const along = (p.x - origin.x) * dx + (p.y - origin.y) * dy
    const across = Math.abs((p.x - origin.x) * dy - (p.y - origin.y) * dx)
    let cost: number
    if (along === 0 && across === 0) {
      if (forward ? i < from : i > from) return
      // Same spot: the nearest index in travel order wins, ahead of any real distance.
      cost = -1 / (1 + Math.abs(i - from))
    } else if (along > 0) {
      cost = along + ACROSS_PENALTY * across
    } else {
      return
    }
    if (cost < bestCost) {
      bestCost = cost
      best = i
    }
  })
  return best
}
