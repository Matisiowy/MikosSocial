import { useState } from 'react'
import { LogOut, Users, Home, MessageCircle } from 'lucide-react'
import { useAuthStore } from '../../stores/auth.store'
import { logout } from '../../api/auth'
import { getApiError } from '../../api/client'
import { Logo } from '../../components/ui/Logo'
import { ThemeToggle } from '../../components/ui/ThemeToggle'

export function FeedPage() {
  const user = useAuthStore(state => state.user)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function handleLogout() {
    setBusy(true)
    setError('')

    try {
      await logout()
    } catch (error) {
      setError(getApiError(error))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4">
        <Logo compact />

        <div className="flex items-center gap-8 text-[var(--muted)]">
          <Home className="text-[var(--brand)]" />
          <Users />
          <MessageCircle />
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />

          <button
            onClick={handleLogout}
            disabled={busy}
            className="ms-icon-button"
            aria-label="Wyloguj się"
            title="Wyloguj się"
          >
            <LogOut size={20} />
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-[650px] p-5">
        <section className="ms-card p-8 text-center">
          <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--brand)] text-3xl font-bold text-white">
            {user?.profile?.displayName?.[0]?.toUpperCase() ?? 'M'}
          </div>

          <h1 className="text-3xl font-bold">
            Witaj, {user?.profile?.displayName ?? user?.username}!
          </h1>

          <p className="mt-2 text-[var(--muted)]">
            @{user?.username}
          </p>

          <p className="mt-5">
            Twoje konto MikosSocial jest aktywne.
          </p>

          <div className="mt-6 rounded-lg bg-[var(--surface-hover)] p-4 text-sm text-[var(--muted)]">
            Tablica aktualności jest w trakcie budowy.
          </div>

          {error && (
            <p role="alert" className="mt-4 text-[var(--danger)]">
              {error}
            </p>
          )}
        </section>
      </main>
    </div>
  )
}
