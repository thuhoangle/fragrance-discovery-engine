import { createFileRoute } from '@tanstack/react-router'
import { Card } from '@/components/ui/card'

export const Route = createFileRoute('/map')({
  component: MapPage,
})

const MAP_DOTS = [
  { pos: 'left-[18%] top-[55%]', pigment: 'bg-pig-woods', label: 'woods' },
  { pos: 'left-[34%] top-[30%]', pigment: 'bg-pig-citrus', label: 'citrus' },
  { pos: 'left-[52%] top-[62%]', pigment: 'bg-pig-spices', label: 'spices' },
  { pos: 'left-[70%] top-[38%]', pigment: 'bg-pig-fresh', label: 'fresh' },
  { pos: 'left-[86%] top-[58%]', pigment: 'bg-pig-gourmand', label: 'gourmand' },
] as const

function MapPage() {
  return (
    <div className="py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        04 — the scent map
        <span className="flex-1 border-t border-border" />
      </p>
      <h1 className="font-display text-5xl font-medium tracking-tight sm:text-6xl">The scent map</h1>
      <p className="mt-6 max-w-[60ch] text-[15px] text-muted-foreground">
        Night section theo design — một vùng tối duy nhất mỗi màn hình. Bản đồ này
        là placeholder: điểm sáng (wardrobe của bạn) + vùng trống (thứ bạn chưa thử)
        sẽ đến từ dữ liệu thật ở slice ②.
      </p>

      <div className="relative mt-10 h-96 overflow-hidden bg-night px-8 py-10">
        <p className="text-[10px] tracking-[0.3em] text-stone-night uppercase">
          fresh ↔ warm / clean ↔ sensual
        </p>
        {MAP_DOTS.map((dot) => (
          <div key={dot.label} className={`absolute ${dot.pos} flex flex-col items-center gap-2`}>
            <div className={`h-4 w-4 rounded-full ${dot.pigment} ring-1 ring-paper`} />
            <span className="text-[9px] uppercase tracking-[0.2em] text-stone-night">{dot.label}</span>
          </div>
        ))}
        <p className="absolute bottom-6 left-8 max-w-[44ch] text-sm text-paper/80">
          Wardrobe của bạn nổi trên bản đồ; hover một điểm để xem pigments. Đây là
          placeholder — interactive viz (SVG + D3) là việc của M2/M3.
        </p>
      </div>

      <Card className="mt-10">
        <div className="p-6">
          <p className="text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
            axe · tạm thời: bright ↔ warm, soapy ↔ skin-like
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Tọa độ mỗi perfume đến từ feature vectors — engine spike S, đóng gói trong{" "}
            <code className="font-mono text-[13px]">packages/domain</code> (slice ②).
          </p>
        </div>
      </Card>
    </div>
  )
}