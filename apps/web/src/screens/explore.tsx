import { useState } from 'react'
import { FAMILIES, FAMILY_HEX, type FamilyId } from '@/data'
import { Bloom } from '@/components/bloom'
import { FamilyWheel } from '@/components/family-wheel'
import { QuietLink } from '@/components/quiet-link'

export function ExploreScreen({ onSeeFamily }: { onSeeFamily: (family: FamilyId) => void }) {
  const [familyId, setFamilyId] = useState<FamilyId>('woods')
  const family = FAMILIES.find((f) => f.id === familyId) ?? FAMILIES[0]

  return (
    <div className="grid items-start gap-10 py-10 lg:grid-cols-[1fr_340px] lg:gap-8">
      <div>
        <h1 className="sr-only">Explore scent families</h1>
        <p className="text-[10px] uppercase tracking-[0.3em] text-muted-foreground">
          select a family — <span className="font-medium text-ink">{family.name}</span>
        </p>
        <div className="mt-6">
          <FamilyWheel selected={familyId} onSelect={setFamilyId} />
        </div>
        <p className="mt-4 text-center font-display text-sm italic text-muted-foreground">
          seven families — the smell groups every perfume falls into.
        </p>
      </div>
      <aside className="flex flex-col">
        <p className="sr-only" aria-live="polite">
          {family.name} family
        </p>
        <div>
          {family.notes.map((note) => (
            <div
              key={note.name}
              className="flex items-center gap-3 border-b border-border py-3 last:border-b-0"
            >
              <i
                aria-hidden="true"
                className="size-[15px] shrink-0 rounded-full ring-1 ring-ink/35"
                style={{ background: FAMILY_HEX[family.id] }}
              />
              <span className="flex-1">
                <span className="block font-display text-xl leading-tight">{note.name}</span>
                <span className="text-[8px] uppercase tracking-[0.22em] text-muted-foreground">
                  {note.role}
                </span>
              </span>
              <span className="max-w-[170px] text-right font-display text-sm italic leading-snug text-muted-foreground">
                {note.def}
              </span>
            </div>
          ))}
        </div>
        <div className="mt-4">
          <QuietLink onClick={() => onSeeFamily(family.id)}>
            see perfumes in {family.name.toLowerCase()} →
          </QuietLink>
        </div>
        <div className="mt-8 flex flex-col items-center">
          <Bloom family={family.id} size={180} />
          <p className="mt-4 font-display text-xs italic text-muted-foreground">
            each family owns one color
          </p>
        </div>
      </aside>
    </div>
  )
}
