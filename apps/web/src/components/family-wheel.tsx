import { useRef, type KeyboardEvent } from 'react'
import { FAMILIES, FAMILY_HEX, type FamilyId } from '@/data'

const CX = 200
const CY = 200
const R = 190 // one lift's worth of headroom under the viewBox top
const HUB = 28 // pivot: wedges start here so they never converge to a single point
const GAP = 0.45 // degrees shaved off each edge → a paper sliver, not a drawn hairline
const LIFT = 8 // the selected slice slides out of the disc, like a fanned card
const HAIRLINE = 'rgba(28,24,19,.48)' // 3.08:1 on paper — the disc edge must clear 1.4.11
const SWEEP = 180 / FAMILIES.length

function polar(deg: number, radius: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)]
}

const pt = (deg: number, radius: number) => {
  const [x, y] = polar(deg, radius)
  return `${x.toFixed(1)} ${y.toFixed(1)}`
}

/** Annular sector: outer arc out, straight edge in to the hub, inner arc back. */
function wedgePath(t0: number, t1: number): string {
  return [
    `M ${pt(t0, R)}`,
    `A ${R} ${R} 0 0 1 ${pt(t1, R)}`,
    `L ${pt(t1, HUB)}`,
    `A ${HUB} ${HUB} 0 0 0 ${pt(t0, HUB)}`,
    'Z',
  ].join(' ')
}

/** Each slice carries its own rim segment, so a lifted slice takes its edge along. */
function rimPath(t0: number, t1: number): string {
  return `M ${pt(t0, R)} A ${R} ${R} 0 0 1 ${pt(t1, R)}`
}

/** Selection mark: a short radial tick at the rim, drawn inside the slice's group. */
function tickPath(mid: number): string {
  return `M ${pt(mid, R - 13)} L ${pt(mid, R - 2)}`
}

/** Depends only on module constants — compute once instead of on every render. */
const WEDGES = FAMILIES.map((family, i) => {
  const mid = 180 + (i + 0.5) * SWEEP
  const t0 = 180 + i * SWEEP + GAP
  const t1 = 180 + (i + 1) * SWEEP - GAP
  return { family, mid, d: wedgePath(t0, t1), rim: rimPath(t0, t1), label: polar(mid, R * 0.78), tick: tickPath(mid) }
})

/** Half-disc: a full circle would hang its lower half below the disc's flat edge. */
const HUB_D = `M ${CX - HUB} ${CY} A ${HUB} ${HUB} 0 0 1 ${CX + HUB} ${CY}`

interface FamilyWheelProps {
  selected: FamilyId
  onSelect: (id: FamilyId) => void
}

export function FamilyWheel({ selected, onSelect }: FamilyWheelProps) {
  const nodes = useRef<Record<string, SVGGElement | null>>({})
  const index = FAMILIES.findIndex((f) => f.id === selected)

  const select = (id: FamilyId) => {
    onSelect(id)
    nodes.current[id]?.focus()
  }

  const onKeyDown = (event: KeyboardEvent<SVGSVGElement>) => {
    const forward = event.key === 'ArrowRight' || event.key === 'ArrowDown'
    const back = event.key === 'ArrowLeft' || event.key === 'ArrowUp'
    if (!forward && !back) return
    event.preventDefault()
    const next = (index + (forward ? 1 : -1) + FAMILIES.length) % FAMILIES.length
    select(FAMILIES[next].id)
  }

  return (
    <svg
      viewBox="0 0 400 208"
      role="radiogroup"
      aria-label="Scent families"
      className="w-full max-w-[560px]"
      onKeyDown={onKeyDown}
    >
      {WEDGES.map(({ family, mid, d, rim, label, tick }) => {
        const isSelected = family.id === selected
        const [lx, ly] = label
        const name = family.name.toUpperCase()
        const words = name.split(' ')
        const multi = name.length > 10
        const [dx, dy] = isSelected ? polar(mid, LIFT) : [CX, CY]
        return (
          <g
            key={family.id}
            role="radio"
            aria-checked={isSelected}
            aria-label={family.name}
            tabIndex={isSelected ? 0 : -1}
            ref={(node) => {
              nodes.current[family.id] = node
            }}
            onClick={() => onSelect(family.id)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onSelect(family.id)
              }
            }}
            className="wheel-wedge cursor-pointer"
            transform={isSelected ? `translate(${(dx - CX).toFixed(1)} ${(dy - CY).toFixed(1)})` : undefined}
          >
            <path d={d} fill={FAMILY_HEX[family.id]} />
            <path d={rim} fill="none" stroke={HAIRLINE} strokeWidth={1} />
            {isSelected && (
              <>
                <path d={tick} fill="none" stroke="var(--paper)" strokeWidth={3.5} strokeLinecap="round" />
                <path d={tick} fill="none" stroke="var(--ink)" strokeWidth={1.5} strokeLinecap="round" />
              </>
            )}
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={family.labelInk === 'ink' ? 'var(--ink)' : 'var(--paper)'}
              className="font-display"
              fontSize={multi ? 8.5 : 9.5}
              letterSpacing={multi ? 0.5 : 0.6}
              fontWeight={isSelected ? 700 : 500}
            >
              {multi
                ? words.map((word, j) => (
                    <tspan key={word} x={lx} dy={j === 0 ? '-0.45em' : '1.05em'}>
                      {word}
                    </tspan>
                  ))
                : name}
            </text>
          </g>
        )
      })}
      <path d={HUB_D} fill="var(--paper)" stroke="rgba(28,24,19,.4)" strokeWidth={1} pointerEvents="none" />
    </svg>
  )
}
