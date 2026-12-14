import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ShieldCheck,
  Link2,
  LoaderCircle,
  CheckCircle2,
  Users,
} from 'lucide-react'

import {
  getPendingIdentity,
  confirmIdentityLink,
  cancelIdentityLink,
} from '../../api/identity'

import type { PendingIdentity } from '../../api/identity'
import { useAuthStore } from '../../stores/auth.store'
import { Logo } from '../ui/Logo'

export function IdentityConfirmation() {
  const user = useAuthStore(state => state.user)

  const [identity, setIdentity] =
    useState<PendingIdentity | null>(null)

  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [success, setSuccess] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getPendingIdentity()
      .then(data => {
        if (active) setIdentity(data)
      })
      .catch(() => {
        if (active) {
          setError(
            'Operacja wygasła lub została rozpoczęta w innej sesji.',
          )
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy || !identity) return

    setBusy(true)
    setError('')

    try {
      await confirmIdentityLink(
        password,
        identity.confirmationId,
      )

      setSuccess(true)
    } catch {
      setError(
        'Nie udało się połączyć kont. Sprawdź hasło lub rozpocznij operację ponownie.',
      )
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  async function cancel() {
    if (busy) return

    setBusy(true)

    try {
      await cancelIdentityLink()
      window.location.replace('/')
    } catch {
      setError('Nie udało się anulować operacji. Spróbuj ponownie.')
      setBusy(false)
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-8 p-5">
      <Logo />

      <section className="ms-card w-full max-w-[460px] p-6">
        {success ? (
          <div className="flex flex-col items-center gap-4 text-center">
            <CheckCircle2 size={56} className="text-green-500" />

            <h1 className="text-2xl font-bold">
              Konta zostały połączone!
            </h1>

            <p className="text-sm text-[var(--muted)]">
              Możesz teraz logować się do MikosSocial
              za pomocą Mikos Identity.
            </p>

            <button
              className="ms-button ms-primary w-full"
              onClick={() => window.location.replace('/')}
            >
              Przejdź do MikosSocial
            </button>
          </div>
        ) : (
          <>
            <div className="mb-6 flex flex-col items-center gap-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#7367f0]/10">
                <ShieldCheck
                  size={36}
                  className="text-[var(--brand)]"
                />
              </div>

              <h1 className="text-2xl font-bold">
                Połącz swoje konta
              </h1>

              <p className="text-sm text-[var(--muted)]">
                Potwierdź powiązanie z Mikos Identity.
              </p>
            </div>

            {loading && (
              <LoaderCircle
                size={30}
                className="mx-auto animate-spin text-[var(--brand)]"
              />
            )}

            {identity && (
              <>
                <div className="rounded-xl border border-[var(--border)] p-4">
                  <div className="flex items-center gap-3">
                    <Users
                      size={28}
                      className="text-[var(--brand)]"
                    />

                    <div className="min-w-0">
                      <p className="font-semibold">MikosSocial</p>
                      <p className="break-all text-sm text-[var(--muted)]">
                        @{user?.username}
                      </p>
                    </div>
                  </div>

                  <Link2
                    size={22}
                    className="mx-auto my-4 text-[var(--muted)]"
                  />

                  <div className="flex items-center gap-3">
                    <ShieldCheck
                      size={28}
                      className="shrink-0 text-[var(--brand)]"
                    />

                    <div className="min-w-0">
                      <p className="font-semibold">Mikos Identity</p>

                      {identity.displayName && (
                        <p className="break-all text-sm">
                          {identity.displayName}
                        </p>
                      )}

                      <p className="break-all text-sm text-[var(--muted)]">
                        {identity.username
                          ? `@${identity.username}`
                          : identity.subject}
                      </p>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={confirm}
                  className="mt-5 flex flex-col gap-3"
                >
                  <p className="text-sm text-[var(--muted)]">
                    Sprawdź, czy oba konta należą do Ciebie.
                    Aby zatwierdzić powiązanie, wpisz aktualne
                    hasło MikosSocial.
                  </p>

                  <input
                    type="password"
                    className="ms-input"
                    placeholder="Aktualne hasło MikosSocial"
                    aria-label="Aktualne hasło MikosSocial"
                    autoComplete="current-password"
                    value={password}
                    onChange={event => setPassword(event.target.value)}
                    maxLength={128}
                    required
                    disabled={busy}
                  />

                  <button
                    type="submit"
                    disabled={busy}
                    className="ms-button ms-primary flex items-center justify-center gap-2"
                  >
                    {busy && (
                      <LoaderCircle
                        size={18}
                        className="animate-spin"
                      />
                    )}

                    Potwierdź powiązanie
                  </button>
                </form>
              </>
            )}

            {error && (
              <div
                role="alert"
                className="mt-4 rounded-lg bg-red-500/10 p-3 text-sm text-[var(--danger)]"
              >
                {error}
              </div>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={cancel}
              className="ms-button ms-secondary mt-3 w-full"
            >
              Anuluj
            </button>
          </>
        )}
      </section>
    </main>
  )
}
