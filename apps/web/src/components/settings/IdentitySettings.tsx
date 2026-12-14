import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import {
  ShieldCheck,
  Link2,
  CheckCircle2,
  LoaderCircle,
} from 'lucide-react'

import {
  getIdentityStatus,
  beginIdentityLink,
} from '../../api/identity'

import type { IdentityStatus } from '../../api/identity'

export function IdentitySettings() {
  const [status, setStatus] = useState<IdentityStatus | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [expanded, setExpanded] = useState(false)
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true

    getIdentityStatus()
      .then(data => {
        if (active) setStatus(data)
      })
      .catch(() => {
        if (active) {
          setError('Nie udało się pobrać statusu konta.')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function connect(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    if (busy) return

    setBusy(true)
    setError('')

    try {
      await beginIdentityLink(password)
    } catch {
      setError(
        'Nie udało się rozpocząć łączenia kont. Sprawdź hasło i spróbuj ponownie.',
      )
    } finally {
      setPassword('')
      setBusy(false)
    }
  }

  return (
    <section className="border-t border-[var(--border)] pt-6">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#7367f0]/10">
          <ShieldCheck
            size={26}
            className="text-[var(--brand)]"
          />
        </div>

        <div>
          <h2 className="text-lg font-bold">
            Mikos Identity
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Centralne konto ekosystemu Mikos
          </p>
        </div>
      </div>

      <p className="my-4 text-sm text-[var(--muted)]">
        Połącz swoje konto z Mikos Identity, aby korzystać
        z jednego loginu w aplikacjach Mikos.
      </p>

      {loading && (
        <LoaderCircle
          size={24}
          className="animate-spin text-[var(--brand)]"
        />
      )}

      {!loading && status && (
        <div className="rounded-xl border border-[var(--border)] p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold">MikosSocial</p>
              <p className="mt-1 text-xs text-[var(--muted)]">
                {status.linked
                  ? 'Konto jest połączone'
                  : 'Konto nie jest połączone'}
              </p>
            </div>

            {status.linked ? (
              <span className="flex items-center gap-2 text-sm text-green-500">
                <CheckCircle2 size={18} />
                Połączono
              </span>
            ) : (
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setExpanded(!expanded)
                  setPassword('')
                  setError('')
                }}
                className="ms-button ms-secondary flex items-center gap-2"
              >
                <Link2 size={17} />
                Połącz
              </button>
            )}
          </div>

          {status.linked && status.linkedAt && (
            <p className="mt-3 text-xs text-[var(--muted)]">
              Połączono: {
                new Date(status.linkedAt).toLocaleDateString('pl-PL')
              }
            </p>
          )}

          {!status.linked && expanded && (
            <form
              onSubmit={connect}
              className="mt-4 flex flex-col gap-3 border-t border-[var(--border)] pt-4"
            >
              <p className="text-sm">
                Potwierdź aktualne hasło do MikosSocial.
                Następnie zalogujesz się do Mikos Identity.
              </p>

              <input
                className="ms-input"
                type="password"
                placeholder="Aktualne hasło"
                aria-label="Aktualne hasło"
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
                Kontynuuj do Mikos Identity
              </button>
            </form>
          )}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-3 rounded-lg bg-red-500/10 p-3 text-sm text-[var(--danger)]"
        >
          {error}
        </div>
      )}

      <p className="mt-4 text-xs text-[var(--muted)]">
        Integracja z MikosChat jest w przygotowaniu.
      </p>
    </section>
  )
}
