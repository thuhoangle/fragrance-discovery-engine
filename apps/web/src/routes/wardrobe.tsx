import { createFileRoute, Link } from '@tanstack/react-router'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'
import { STUB_PERFUMES } from '@/lib/stub-data'

export const Route = createFileRoute('/wardrobe')({
  component: WardrobePage,
})

const WARDROBE_STATES = [
  { id: 'eau-duelle', state: 'owned' },
  { id: 'tam-dao-diptyque', state: 'owned' },
  { id: 'gypsy-water-byredo', state: 'sample' },
  { id: 'sauvage-dior', state: 'tried' },
  { id: 'neroli-portofino-tom-ford', state: 'wishlist' },
] as const

const STATE_BADGE: Record<string, 'default' | 'secondary' | 'outline'> = {
  owned: 'default',
  sample: 'secondary',
  tried: 'outline',
  wishlist: 'outline',
}

function WardrobePage() {
  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        02 — wardrobe
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">Wardrobe</h1>
      <p className="mt-6 max-w-[60ch] text-[15px] text-muted-foreground">
        Tủ nước hoa của bạn — placeholder với stub data địa phương. Khi có API
        (slice ② + Supabase slice ③), danh sách này đọc từ DB của user.
      </p>

      <div className="mt-10 grid gap-4 sm:grid-cols-2">
        {WARDROBE_STATES.map((item) => {
          const perfume = STUB_PERFUMES.find((p) => p.id === item.id)
          if (!perfume) return null
          return (
            <Card key={item.id}>
              <div className="flex items-center justify-between gap-4 p-6">
                <div>
                  <p className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
                    {perfume.house}
                  </p>
                  <h3 className="font-display mt-1 text-2xl font-medium tracking-tight">
                    <Link
                      to="/perfume/$slug"
                      params={{ slug: perfume.id }}
                      className="underline decoration-border underline-offset-4 transition-colors hover:text-stone"
                    >
                      {perfume.name}
                    </Link>
                  </h3>
                </div>
                <Badge variant={STATE_BADGE[item.state]}>{item.state}</Badge>
              </div>
            </Card>
          )
        })}
      </div>

      <Separator className="mt-10" />
      <p className="mt-6 text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
        wishlist + wear logs sẽ nằm ở đây — M2/M3
      </p>
    </div>
  )
}