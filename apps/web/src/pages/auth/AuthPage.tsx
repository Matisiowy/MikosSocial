import { useState } from 'react'
import type { FormEvent } from 'react'
import { Eye, EyeOff, LoaderCircle, ShieldCheck } from 'lucide-react'

import { login, register } from '../../api/auth'
import { loginWithIdentity } from '../../api/identity'
import { getApiError } from '../../api/client'
import { Logo } from '../../components/ui/Logo'
import { ThemeToggle } from '../../components/ui/ThemeToggle'

export function AuthPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [identifier, setIdentifier] = useState('')
  const [username, setUsername] = useState('')
  const [email, setEmail] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [visible, setVisible] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(() => {
    try {
      return sessionStorage.getItem('mikossocial-identity-error') ?? ''
    } catch {
      return ''
    }
  })

  const registering = mode === 'register'

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy) return

    setBusy(true)
    setError('')
    sessionStorage.removeItem('mikossocial-identity-error')

    try {
      if (registering) {
        await register({
          username,
          email,
          displayName,
          password,
          remember,
        })
      } else {
        await login({
          identifier,
          password,
          remember,
        })
      }
    } catch (error) {
      setError(getApiError(error))
    } finally {
      setBusy(false)
    }
  }

  function switchMode() {
    sessionStorage.removeItem('mikossocial-identity-error')
    setMode(registering ? 'login' : 'register')
    setError('')
    setPassword('')
    setVisible(false)
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="flex justify-end p-6">
        <ThemeToggle />
      </header>

      <main className="flex-1 flex items-center justify-center px-5 py-10">
        <div className="grid w-full max-w-[1000px] items-center gap-12 md:grid-cols-[1fr_400px]">

          <section className="text-center md:text-left">
            <div className="flex justify-center md:justify-start">
              <Logo />
            </div>

            <h1 className="mt-7 text-4xl font-bold tracking-tight md:text-5xl">
              Twój świat.<br />
              Twoi znajomi.
            </h1>

            <p className="mt-5 max-w-md text-xl text-[var(--muted)]">
              Pozostań w kontakcie, dziel się chwilami
              i odkrywaj swoją społeczność.
            </p>
          </section>

          <section className="ms-card p-6">
            <h2 className="mb-1 text-2xl font-bold">
              {registering ? 'Utwórz konto' : 'Witaj ponownie'}
            </h2>

            <p className="mb-6 text-sm text-[var(--muted)]">
              {registering
                ? 'Dołącz do społeczności MikosSocial.'
                : 'Zaloguj się do swojego konta.'}
            </p>

            <form onSubmit={submit} className="flex flex-col gap-3">
              {registering ? (
                <>
                  <input
                    className="ms-input"
                    placeholder="Imię lub nazwa wyświetlana"
                    aria-label="Nazwa wyświetlana"
                    autoComplete="name"
                    value={displayName}
                    onChange={e => setDisplayName(e.target.value)}
                    maxLength={64}
                    required
                  />

                  <input
                    className="ms-input"
                    placeholder="Nazwa użytkownika"
                    aria-label="Nazwa użytkownika"
                    autoComplete="username"
                    value={username}
                    onChange={e => setUsername(e.target.value)}
                    pattern="[a-zA-Z0-9_]{3,32}"
                    required
                  />

                  <input
                    className="ms-input"
                    placeholder="Adres e-mail"
                    aria-label="Adres e-mail"
                    autoComplete="email"
                    type="email"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    maxLength={254}
                    required
                  />
                </>
              ) : (
                <input
                  className="ms-input"
                  placeholder="E-mail lub nazwa użytkownika"
                  aria-label="E-mail lub nazwa użytkownika"
                  autoComplete="username"
                  value={identifier}
                  onChange={e => setIdentifier(e.target.value)}
                  required
                />
              )}

              <div className="relative">
                <input
                  className="ms-input pr-12"
                  placeholder="Hasło"
                  aria-label="Hasło"
                  type={visible ? 'text' : 'password'}
                  autoComplete={registering ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  minLength={registering ? 12 : 1}
                  maxLength={128}
                  required
                />

                <button
                  type="button"
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[var(--muted)]"
                  onClick={() => setVisible(!visible)}
                  aria-label={visible ? 'Ukryj hasło' : 'Pokaż hasło'}
                >
                  {visible ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>

              {registering && (
                <p className="text-xs text-[var(--muted)]">
                  Hasło musi zawierać co najmniej 12 znaków.
                </p>
              )}

              <label className="flex items-center gap-2 py-2 text-sm">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={e => setRemember(e.target.checked)}
                  className="h-4 w-4 accent-[var(--brand)]"
                />
                Zapamiętaj mnie
              </label>

              {error && (
                <div role="alert" className="rounded-lg bg-red-500/10 p-3 text-sm text-[var(--danger)]">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="ms-button ms-primary flex items-center justify-center gap-2 text-lg"
              >
                {busy && <LoaderCircle size={20} className="animate-spin" />}
                {registering ? 'Zarejestruj się' : 'Zaloguj się'}
              </button>
            </form>

            {!registering && (
              <>
                <div className="my-5 flex items-center gap-3">
                  <div className="flex-1 border-t border-[var(--border)]" />
                  <span className="text-sm text-[var(--muted)]">lub</span>
                  <div className="flex-1 border-t border-[var(--border)]" />
                </div>

                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    sessionStorage.removeItem('mikossocial-identity-error')
                    loginWithIdentity()
                  }}
                  className="ms-button ms-secondary flex w-full items-center justify-center gap-2"
                >
                  <ShieldCheck size={21} className="text-[var(--brand)]" />
                  Zaloguj przez Mikos Identity
                </button>

                <p className="mt-3 text-center text-xs text-[var(--muted)]">
                  Jedno konto dla całego ekosystemu Mikos.
                </p>
              </>
            )}

            <div className="my-6 border-t border-[var(--border)]" />

            <button
              type="button"
              disabled={busy}
              onClick={switchMode}
              className="ms-button ms-secondary w-full"
            >
              {registering ? 'Mam już konto' : 'Utwórz nowe konto'}
            </button>
          </section>
        </div>
      </main>

      <footer className="p-6 text-center text-xs text-[var(--muted)]">
        MikosSocial © 2026 · Open Source · Pre-alpha 0.1.0
      </footer>
    </div>
  )
}
