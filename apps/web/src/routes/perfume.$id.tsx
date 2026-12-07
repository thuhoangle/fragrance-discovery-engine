import { createFileRoute, Link } from '@tanstack/react-router'
import { DetailScreen } from '@/screens/detail'

export const Route = createFileRoute('/perfume/$id')({
  component: PerfumeDetailPage,
})

function PerfumeDetailPage() {
  const { id } = Route.useParams()
  return (
    <div>
      {id !== 'sycomore' && (
        <p className="pt-6 text-[10px] uppercase tracking-[0.26em] text-muted-foreground">
          stub — mọi id tạm về Sycomore, dữ liệu thật từ slice ②
          <Link
            to="/"
            className="ml-3 text-stone underline decoration-border underline-offset-4 hover:text-ink"
          >
            explore
          </Link>
        </p>
      )}
      <DetailScreen />
    </div>
  )
}
