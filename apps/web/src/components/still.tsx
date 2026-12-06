import type { CSSProperties } from 'react'

interface Layer {
  style: CSSProperties
}

const STILLS: Record<'onboarding' | 'detail', Layer[]> = {
  onboarding: [
    { style: { left: '-12%', top: '-45%', width: '78%', height: '180%', background: '#8F8779', borderRadius: '48% 52% 46% 54%', filter: 'blur(30px)' } },
    { style: { right: '-18%', top: '-20%', width: '70%', height: '150%', background: '#D7D1C4', borderRadius: '55% 45% 60% 40%', filter: 'blur(30px)' } },
    { style: { left: '26%', top: '30%', width: '52%', height: '92%', background: '#A79E8F', borderRadius: '44% 56% 52% 48%', filter: 'blur(30px)' } },
    { style: { left: '18%', top: '22%', width: '64%', height: '70%', background: 'radial-gradient(closest-side, rgba(125,106,86,.55), transparent 72%)', borderRadius: '50%', filter: 'blur(44px)' } },
  ],
  detail: [
    { style: { left: '-6%', top: '-60%', width: '56%', height: '210%', background: '#8B8375', borderRadius: '50%', filter: 'blur(30px)' } },
    { style: { right: '-10%', top: '-30%', width: '64%', height: '170%', background: '#D9D3C6', borderRadius: '52% 48% 44% 56%', filter: 'blur(30px)' } },
    { style: { left: '34%', top: '-10%', width: '30%', height: '130%', background: '#A79E8F', borderRadius: '46% 54% 52% 48%', filter: 'blur(30px)' } },
    { style: { left: '10%', bottom: '-20%', width: '50%', height: '80%', background: 'radial-gradient(closest-side, rgba(125,106,86,.6), transparent 72%)', borderRadius: '50%', filter: 'blur(44px)' } },
  ],
}

const GRAIN =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='140' height='140'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='140' height='140' filter='url(%23n)'/%3E%3C/svg%3E\")"

export function Still({ variant, height }: { variant: 'onboarding' | 'detail'; height: number }) {
  return (
    <div aria-hidden="true" className="relative overflow-hidden bg-[#DBD5C8]" style={{ height }}>
      {STILLS[variant].map((layer, i) => (
        <span key={i} className="absolute" style={layer.style} />
      ))}
      <span className="absolute inset-0" style={{ backgroundImage: GRAIN, opacity: 0.07 }} />
    </div>
  )
}
