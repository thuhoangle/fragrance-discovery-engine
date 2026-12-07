import { useState } from 'react'
import { cn } from '@/lib/utils'
import { supabase, isSupabaseConfigured } from '@/lib/supabase'
import { useSession } from '@/lib/auth'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { QuietLink } from '@/components/quiet-link'

/**
 * Email sign-in. One Supabase email carries both a magic link and a one-time
 * code (the templates in supabase/templates include `{{ .Token }}`), so the
 * user can tap the link or type the code here. The invite allowlist gates who
 * can exist at all. States: not-configured → email form → link-or-code →
 * signed-in (email + role + sign out).
 */
export function SignInCard() {
  const { session, loading } = useSession()
  const [email, setEmail] = useState('')
  const [sending, setSending] = useState(false)
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  if (!isSupabaseConfigured) {
    return (
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        auth not configured — set VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.
      </p>
    )
  }

  if (loading) {
    return <p className="text-[11px] text-muted-foreground">sign-in …</p>
  }

  if (session?.user) {
    const meta = session.user.app_metadata as { role?: string } | undefined
    const role = meta?.role ?? 'member'
    return (
      <div className="flex flex-col items-start gap-2">
        <p className="text-[11px] text-muted-foreground">
          signed in as{' '}
          <span className="font-medium text-ink">{session.user.email}</span>
          <span
            className={cn(
              'ml-2 inline-block rounded-full border px-2 py-0.5 text-[10px] uppercase tracking-[0.18em]',
              role === 'admin'
                ? 'border-ink/30 bg-ink/5 text-ink'
                : 'border-border text-muted-foreground',
            )}
          >
            {role}
          </span>
        </p>
        <QuietLink onClick={() => void supabase?.auth.signOut()}>sign out →</QuietLink>
      </div>
    )
  }

  const submit = async () => {
    if (!supabase || !email.trim()) return
    setSending(true)
    setError(null)
    const { error: err } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: window.location.origin },
    })
    setSending(false)
    if (err) {
      setError(err.message)
      return
    }
    setSentTo(email.trim())
    setEmail('')
  }

  if (sentTo) {
    return <CodeForm email={sentTo} onRestart={() => setSentTo(null)} />
  }

  // form (idle → sending → sent)
  return (
    <form className="flex flex-col items-start gap-3" onSubmit={(e) => { e.preventDefault(); void submit() }}>
      <label htmlFor="magic-email" className="sr-only">
        email
      </label>
      <Input
        id="magic-email"
        type="email"
        autoComplete="email"
        placeholder="you@example.com"
        value={email}
        onChange={(e) => setEmail(e.target.value)}
        className="max-w-[260px]"
      />
      <Button type="submit" disabled={sending || !email.trim()} variant="outline" size="sm">
        {sending ? 'sending …' : 'email me a link or code →'}
      </Button>
      {error && (
        <p role="alert" className="text-[11px] leading-relaxed text-destructive">
          {error}
        </p>
      )}
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        invite only — if your email isn't in the list, you'll be turned away before an account exists.
      </p>
    </form>
  )
}

/** Second step: the mail is out; sign in by its link or by typing its code. */
function CodeForm({ email, onRestart }: { email: string; onRestart: () => void }) {
  const [code, setCode] = useState('')
  const [verifying, setVerifying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const token = code.replace(/\s+/g, '')

  const verify = async () => {
    if (!supabase || !token) return
    setVerifying(true)
    setError(null)
    // On success onAuthStateChange swaps the whole card to the signed-in state.
    const { error: err } = await supabase.auth.verifyOtp({ email, token, type: 'email' })
    setVerifying(false)
    if (err) setError(err.message)
  }

  return (
    <form className="flex flex-col items-start gap-3" onSubmit={(e) => { e.preventDefault(); void verify() }}>
      <p className="text-[11px] leading-relaxed text-muted-foreground">
        check {email} — tap the link, or type the code from the same email.
      </p>
      <label htmlFor="otp-code" className="sr-only">
        code from the email
      </label>
      <Input
        id="otp-code"
        inputMode="numeric"
        autoComplete="one-time-code"
        placeholder="123456"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        className="max-w-[160px] tracking-[0.3em]"
      />
      <Button type="submit" disabled={verifying || !token} variant="outline" size="sm">
        {verifying ? 'checking …' : 'sign in with code →'}
      </Button>
      {error && (
        <p role="alert" className="text-[11px] leading-relaxed text-destructive">
          {error}
        </p>
      )}
      <QuietLink onClick={onRestart}>use another email →</QuietLink>
    </form>
  )
}
