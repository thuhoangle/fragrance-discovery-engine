import { FAMILY_HEX, type FamilyId } from '@/data'

export function Bloom({ family, size = 200 }: { family: FamilyId; size?: number }) {
  const hex = FAMILY_HEX[family]
  return (
    <div aria-hidden="true" className="relative bloom-breathe" style={{ width: size, height: size }}>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="absolute rounded-full"
          style={{
            inset: `${i * 11}%`,
            background: hex,
            opacity: 0.16 + i * 0.18,
            filter: `blur(${10 - i * 2}px)`,
          }}
        />
      ))}
    </div>
  )
}
