import type { PigmentFamily } from '@fde/domain'

/** A null family (unknown, or nothing rated yet) blooms in neutral stone. */
export function Bloom({ family, size = 200 }: { family: PigmentFamily | null; size?: number }) {
  const fill = family ? `var(--pig-${family})` : 'var(--stone)'
  return (
    <div aria-hidden="true" className="relative bloom-breathe" style={{ width: size, height: size }}>
      {[0, 1, 2, 3].map((i) => (
        <span
          key={i}
          className="absolute rounded-full motion-safe:transition-[background-color] motion-safe:duration-1000"
          style={{
            inset: `${i * 11}%`,
            background: fill,
            opacity: 0.16 + i * 0.18,
            filter: `blur(${10 - i * 2}px)`,
          }}
        />
      ))}
    </div>
  )
}
