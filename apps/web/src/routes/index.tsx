import { createFileRoute, Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { FAMILY_PIGMENT_BG, FAMILY_PIGMENT_TEXT } from '@/lib/pigments'
import { STUB_PERFUMES } from '@/lib/stub-data'

export const Route = createFileRoute('/')({
  component: ExplorePage,
})

function PerfumeCard({ id, name, house, family }: { id: string; name: string; house: string; family: string }) {
  return (
    <Card className="relative">
      <div className="p-6">
        <div className={`mb-4 h-16 w-full border border-border ${FAMILY_PIGMENT_BG[family as keyof typeof FAMILY_PIGMENT_BG]}`}>
          <span className={`block px-3 pt-1 text-[9px] uppercase tracking-[0.16em] ${FAMILY_PIGMENT_TEXT[family as keyof typeof FAMILY_PIGMENT_TEXT]}`}>
            {family}
          </span>
        </div>
        <p className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">{house}</p>
        <h3 className="font-display mt-1 text-2xl font-medium tracking-tight">{name}</h3>
        <Link
          to="/perfume/$id"
          params={{ id }}
          className="mt-4 inline-block text-[11px] font-medium uppercase tracking-[0.22em] text-stone underline decoration-border underline-offset-4 transition-colors hover:text-ink"
        >
          open →
        </Link>
      </div>
    </Card>
  )
}

function ExplorePage() {
  const featured = STUB_PERFUMES.slice(0, 3)

  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        01 — explore
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display max-w-[24ch] text-5xl font-medium leading-tight tracking-tight sm:text-6xl">
        A wardrobe that <em className="text-stone">learns</em> what you reach for.
      </h1>
      <p className="mt-6 max-w-[60ch] text-[15px] text-muted-foreground">
        Placeholder cho route Explore — danh sách perfume dưới đây là stub data
        địa phương (xem <code className="font-mono text-[13px]">src/lib/stub-data.ts</code>),
        sẽ thay bằng API + similarity thật từ slice ② trở đi.
      </p>

      <div className="mt-10 max-w-sm">
        <label htmlFor="search" className="mb-2 block text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
          Search a fragrance
        </label>
        <Input id="search" placeholder="e.g. Eau Duelle — or 'less vanilla'" />
      </div>

      <p className="mt-14 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        featured — stub
      </p>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {featured.map((p) => (
          <PerfumeCard key={p.id} id={p.id} name={p.name} house={p.house} family={p.family} />
        ))}
      </div>

      <div className="mt-14 flex items-center gap-3">
        <Button variant="outline">Add to wardrobe</Button>
        <Badge variant="secondary">sample</Badge>
        <Badge variant="outline">wishlist</Badge>
      </div>
    </div>
  )
}