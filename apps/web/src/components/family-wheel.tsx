import { useRef, type KeyboardEvent } from 'react'
import { FAMILIES, FAMILY_HEX, type FamilyId } from '@/data'

const CX = 200
const CY = 200
const R = 200
const SWEEP = 180 / FAMILIES.length

function polar(deg: number, radius: number): [number, number] {
  const rad = (deg * Math.PI) / 180
  return [CX + radius * Math.cos(rad), CY + radius * Math.sin(rad)]
}

function wedgePath(t0: number, t1: number): string {
  const [x0, y0] = polar(t0, R)
  const [x1, y1] = polar(t1, R)
  const arc = `A ${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`
  return `M ${CX} ${CY} L ${x0.toFixed(1)} ${y0.toFixed(1)} ${arc} Z`
}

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
      viewBox="0 0 400 210"
      role="radiogroup"
      aria-label="Scent families"
      className="w-full max-w-[560px]"
      onKeyDown={onKeyDown}
    >
      {FAMILIES.map((family, i) => {
        const t0 = 180 + i * SWEEP
        const isSelected = family.id === selected
        const [lx, ly] = polar(180 + (i + 0.5) * SWEEP, R * 0.62)
        const name = family.name.toUpperCase()
        const words = name.split(' ')
        const multi = name.length > 10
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
          >
            <path
              d={wedgePath(t0, t0 + SWEEP)}
              fill={FAMILY_HEX[family.id]}
              stroke={isSelected ? 'var(--ink)' : 'rgba(28,24,19,.18)'}
              strokeWidth={isSelected ? 2 : 1}
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fill={family.labelInk === 'ink' ? 'var(--ink)' : 'var(--paper)'}
              fontSize={multi ? 8.5 : 9.5}
              letterSpacing={multi ? 0.8 : 1.2}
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
      <Pointer index={index} />
    </svg>
  )
}

function Pointer({ index }: { index: number }) {
  const angle = 180 + (index + 0.5) * SWEEP
  const [tx, ty] = polar(angle, R - 18)
  const [b1x, b1y] = polar(angle - 2.6, R - 3)
  const [b2x, b2y] = polar(angle + 2.6, R - 3)
  return (
    <polygon
      points={`${tx},${ty} ${b1x},${b1y} ${b2x},${b2y}`}
      fill="var(--ink)"
      stroke="var(--paper)"
      strokeWidth={1.2}
    />
  )
}
