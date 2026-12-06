import { createFileRoute, Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { FAMILY_PIGMENT_BG, FAMILY_PIGMENT_TEXT } from '@/lib/pigments'
import { STUB_PERFUMES } from '@/lib/stub-data'

export const Route = createFileRoute('/perfume/$id')({
  component: PerfumeDetailPage,
})

function PerfumeDetailPage() {
  const { id } = Route.useParams()
  const perfume = STUB_PERFUMES.find((p) => p.id === id)

  if (!perfume) {
    return (
      <div className="py-16">
        <h1 className="font-display text-5xl font-medium tracking-tight">Không tìm thấy</h1>
        <p className="mt-4 max-w-[52ch] text-[15px] text-muted-foreground">
          Chưa có stub nào mang id <code className="font-mono text-[13px]">{id}</code>.
          Đây là route placeholder — dữ liệu thật đến từ slice ②.
        </p>
        <Link
          to="/"
          className="mt-8 inline-block text-[11px] font-medium uppercase tracking-[0.22em] text-stone underline decoration-border underline-offset-4 hover:text-ink"
        >
          ← explore
        </Link>
      </div>
    )
  }

  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        03 — detail
        <span className="flex-1 border-t border-border" />
      </p>

      <div className="grid gap-10 lg:grid-cols-[1fr_320px]">
        <div>
          <p className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">{perfume.house}</p>
          <h1 className="font-display mt-2 text-5xl font-medium tracking-tight sm:text-6xl">
            {perfume.name}
          </h1>
          <div
            className={`mt-8 flex h-24 items-end border border-border px-4 py-3 ${FAMILY_PIGMENT_BG[perfume.family]}`}
          >
            <span className={`text-[10px] uppercase tracking-[0.2em] ${FAMILY_PIGMENT_TEXT[perfume.family]}`}>
              {perfume.family}
            </span>
          </div>

          <h2 className="mt-10 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">notes — stub</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            {perfume.notes.map((note) => (
              <Badge key={note} variant="outline">
                {note}
              </Badge>
            ))}
          </div>
        </div>

        <aside className="space-y-4">
          <Card>
            <div className="p-6">
              <p className="text-[11px] uppercase tracking-[0.3em] text-muted-foreground">similar</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                Panel "similar + giải thích" sẽ render ở đây (shared notes/accords, điểm giống nhau)
                — engine từ spike S, api từ slice ②.
              </p>
              <Separator className="my-4" />
              <p className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
                chưa có data · stub phải xoá
              </p>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  )
}