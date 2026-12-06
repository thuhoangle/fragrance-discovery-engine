import { type ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Separator } from '@/components/ui/separator'

const PIGMENTS = [
  { name: 'Spices', hex: '#766A70', deep: true },
  { name: 'Gourmand', hex: '#D5BFA8', deep: false },
  { name: 'White Flowers', hex: '#E9D9CD', deep: false },
  { name: 'Animalic', hex: '#C0B6A4', deep: false },
  { name: 'Woods', hex: '#7D6A56', deep: true },
  { name: 'Fresh', hex: '#6C6E5D', deep: true },
  { name: 'Citrus', hex: '#C9BD8F', deep: false },
] as const

function Section({ no, title, children }: { no: string; title: string; children: ReactNode }) {
  return (
    <section className="border-b border-border py-16">
      <p className="mb-6 flex items-center gap-4 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
        {no}
        <span className="flex-1 border-t border-border" />
      </p>
      <h2 className="font-display text-4xl font-medium tracking-tight sm:text-5xl">{title}</h2>
      <div className="mt-8">{children}</div>
    </section>
  )
}

function Wheel() {
  const labels = [
    { name: 'Spices', pos: 'left-[8%] top-[55%]', ink: false },
    { name: 'Gourmand', pos: 'left-[25%] top-[28%]', ink: true },
    { name: 'White Flowers', pos: 'left-[42%] top-[20%]', ink: true },
    { name: 'Animalic', pos: 'left-[58%] top-[20%]', ink: true },
    { name: 'Woods', pos: 'left-[75%] top-[28%]', ink: false },
    { name: 'Fresh', pos: 'left-[92%] top-[55%]', ink: false },
  ]
  return (
    <figure>
      <div
        className="relative h-[170px] w-[320px] overflow-hidden rounded-t-[160px]"
        style={{
          background:
            'conic-gradient(from 270deg, var(--pig-spices) 0deg 30deg, var(--pig-gourmand) 30deg 60deg, var(--pig-whiteflower) 60deg 90deg, var(--pig-animalic) 90deg 120deg, var(--pig-woods) 120deg 150deg, var(--pig-fresh) 150deg 180deg)',
          boxShadow: 'inset 0 0 0 1px rgba(28,24,19,.35)',
        }}
      >
        {labels.map((l) => (
          <span
            key={l.name}
            className={`absolute w-16 -translate-x-1/2 -translate-y-1/2 text-center text-[9.5px] font-medium tracking-[0.14em] uppercase ${
              l.ink ? 'text-ink' : 'text-paper'
            } ${l.pos}`}
          >
            {l.name}
          </span>
        ))}
      </div>
      <figcaption className="mt-4 max-w-[52ch] text-sm text-muted-foreground">
        The family wheel — paper text only on the three AA-darkened wedges (Spices, Woods, Fresh);
        ink text on the light four. Keyboard-operable as a radiogroup in the real UI.
      </figcaption>
    </figure>
  )
}

export default function App() {
  return (
    <div className="mx-auto max-w-5xl px-6 pb-24 sm:px-10">
      <header className="flex flex-wrap items-baseline justify-between gap-6 border-b border-border py-8">
        <div className="flex items-center gap-4">
          <div className="grid h-11 w-11 place-items-center border border-silver font-mark text-2xl">
            F
          </div>
          <div>
            <p className="text-[13px] font-medium tracking-[0.32em] uppercase">
              Fragrance&nbsp;Discovery
            </p>
            <p className="mt-1 text-[10px] tracking-[0.22em] text-muted-foreground uppercase">
              design system · m0 slice
            </p>
          </div>
        </div>
        <p className="text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
          your taste, made visible
        </p>
      </header>

      <div className="py-20">
        <p className="font-display max-w-[22ch] text-5xl font-medium leading-tight sm:text-6xl">
          A wardrobe that <em className="text-stone">learns</em> what you reach for.
        </p>
        <p className="mt-6 max-w-[60ch] text-[15px] text-muted-foreground">
          Ink on warm bone. All chromatic life comes from the data — seven note-family pigments,
          one per family. No shadows, no gradients, hairlines and wide-tracked caps.
          <span className="block font-mark mt-8 text-3xl text-ink">F</span>
        </p>
      </div>

      <Section no="01" title="Palette">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {[
            ['Paper', '#F3EFE7'],
            ['Paper 2', '#EBE5D9'],
            ['Ink', '#1C1813'],
            ['Stone', '#6B6353'],
            ['Night', '#151210'],
            ['Silver', '#B9B8B5'],
          ].map(([name, hex]) => (
            <div key={name} className="flex flex-col gap-2">
              <div className="h-20 border border-border" style={{ background: hex }} />
              <p className="text-[10px] font-medium tracking-[0.14em] uppercase">{name}</p>
              <p className="font-mono text-[11px] text-muted-foreground">{hex}</p>
            </div>
          ))}
        </div>
        <p className="mt-10 text-[11px] tracking-[0.3em] text-muted-foreground uppercase">
          note-family pigments — one per family
        </p>
        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
          {PIGMENTS.map((p) => (
            <div key={p.name} className="flex flex-col gap-2">
              <div
                className={`grid h-20 place-items-center border ${p.deep ? 'border-transparent' : 'border-border'}`}
                style={{ background: p.hex }}
              >
                <span className={`text-[9px] tracking-[0.16em] uppercase ${p.deep ? 'text-paper' : 'text-ink'}`}>
                  {p.name}
                </span>
              </div>
              <p className="font-mono text-[11px] text-muted-foreground">{p.hex}</p>
            </div>
          ))}
        </div>
        <p className="mt-5 max-w-[62ch] text-sm text-muted-foreground">
          Three pigments are AA-darkened (paper text on fills — wedges, night map dots); the light
          four host ink text. Every pigment graphic on bone pairs the fill with a 1px ring — the
          fills alone are only 1.2–1.8:1.
        </p>
      </Section>

      <Section no="02" title="Type">
        <div className="grid gap-10 sm:grid-cols-3">
          <div>
            <p className="mb-4 text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
              display — Cormorant Garamond 500
            </p>
            <p className="font-display text-5xl font-medium leading-tight">
              Oud is a dry, <em>quiet</em> wood.
            </p>
          </div>
          <div>
            <p className="mb-4 text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
              ui — Inter 400/500
            </p>
            <p className="text-[13px] font-medium tracking-[0.3em] uppercase leading-[2.2]">
              Search
              <br />
              Wardrobe
              <br />
              The map
            </p>
          </div>
          <div>
            <p className="mb-4 text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
              mark — UnifrakturMaguntia
            </p>
            <p className="font-mark text-6xl">F</p>
            <p className="mt-2 text-[11px] text-muted-foreground">
              blackletter monogram — one use per screen, never body copy
            </p>
          </div>
        </div>
      </Section>

      <Section no="03" title="Controls">
        <div className="flex flex-wrap items-center gap-3">
          <Button>Add to wardrobe</Button>
          <Button variant="outline">Compare</Button>
          <Button variant="secondary">Log wear</Button>
          <Button variant="ghost">Reset</Button>
          <Button variant="destructive">Remove</Button>
          <Button variant="link" className="px-1 text-[10px] tracking-[0.24em] uppercase">
            see 6 similar in woods →
          </Button>
        </div>
        <div className="mt-10 max-w-sm">
          <label htmlFor="search" className="mb-2 block text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
            Search a fragrance
          </label>
          <Input id="search" placeholder="e.g. Eau Duelle — or 'less vanilla'" />
        </div>
        <div className="mt-10 flex flex-wrap items-center gap-2">
          <Badge>Owner</Badge>
          <Badge variant="secondary">sample</Badge>
          <Badge variant="outline">wishlist</Badge>
          <Badge
            className="bg-pig-citrus text-ink hover:bg-pig-citrus"
          >
            citrus · bergamot
          </Badge>
        </div>
      </Section>

      <Section no="04" title="The family wheel">
        <Wheel />
      </Section>

      <Section no="05" title="Notes as lexicon entries">
        <Card className="max-w-md">
          <div className="p-6">
            <p className="text-[10px] tracking-[0.26em] text-muted-foreground uppercase">
              cedar — n. · base
            </p>
            <p className="font-display mt-3 text-2xl italic text-stone">
              a dry, woody quiet; pencil shavings and still air.
            </p>
          </div>
        </Card>
        <p className="mt-4 max-w-[60ch] text-sm text-muted-foreground">
          Data as dictionary, never bland cards. Term, role mark, one deadpan definition.
        </p>
      </Section>

      <Section no="06" title="Explanations are bars, not prose">
        <div className="max-w-lg space-y-5">
          <div>
            <div className="mb-2 flex justify-between text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
              <span>iris, musk, powdery — 62% of the match</span>
              <span>.62</span>
            </div>
            <div className="h-[6px] w-full bg-muted">
              <div className="h-full w-[62%] bg-primary" />
            </div>
          </div>
          <div>
            <div className="mb-2 flex justify-between text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
              <span>differs: warmer +0.3 on fresh↔warm</span>
              <span>.30</span>
            </div>
            <div className="h-[6px] w-full bg-muted">
              <div className="h-full w-[30%] bg-pig-woods" />
            </div>
          </div>
        </div>
        <p className="mt-5 max-w-[60ch] text-sm text-muted-foreground">
          Width + percentage text — color is never the only signal.
        </p>
      </Section>

      <Section no="07" title="The night section">
        <div className="relative h-72 overflow-hidden bg-night px-8 py-10">
          <p className="text-[10px] tracking-[0.3em] text-stone-night uppercase">
            the scent map — fresh ↔ warm / clean ↔ sensual
          </p>
          {[
            ['left-[18%] top-[55%]', 'bg-pig-woods', 'x'],
            ['left-[34%] top-[30%]', 'bg-pig-citrus', 'y'],
            ['left-[52%] top-[62%]', 'bg-pig-spices', 'z'],
            ['left-[70%] top-[38%]', 'bg-pig-fresh', 'w'],
            ['left-[86%] top-[58%]', 'bg-pig-gourmand', 'v'],
          ].map(([pos, color, label]) => (
            <div key={label} className={`absolute ${pos} flex flex-col items-center gap-2`}>
              <div className={`h-4 w-4 rounded-full ${color} ring-1 ring-paper`} />
              <span className="text-[9px] tracking-[0.2em] text-stone-night uppercase">{label}</span>
            </div>
          ))}
          <p className="absolute bottom-6 left-8 max-w-[44ch] text-sm text-paper/80">
            Your wardrobe floats on the map; hover a point for its pigments. Every dot wears a 1px
            paper ring.
          </p>
        </div>
      </Section>

      <footer className="pt-12">
        <Separator className="mb-8" />
        <p className="text-[11px] tracking-[0.22em] text-muted-foreground uppercase">
          tokens from docs/design-direction.md v0.1 — theme · apps/web
        </p>
      </footer>
    </div>
  )
}