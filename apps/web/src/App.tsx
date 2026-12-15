import { SocialQueryProvider } from './providers/SocialQueryProvider'
import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useAuthStore } from './stores/auth.store'
import { restoreSession, exchangeIdentity } from './api/auth'
import { AuthPage } from './pages/auth/AuthPage'
import { FeedPage } from './pages/feed/FeedPage'
import { Logo } from './components/ui/Logo'
import { IdentityConfirmation } from './components/settings/IdentityConfirmation'

let startupPromise: Promise<void> | null = null

function initializeSession(): Promise<void> {
  if (startupPromise) return startupPromise

  const url = new URL(window.location.href)
  const identity = url.searchParams.get('identity')

  startupPromise = (async () => {
    if (identity === 'login') {
      try {
        await exchangeIdentity()
      } catch {
        sessionStorage.setItem(
          'mikossocial-identity-error',
          'Nie udało się zalogować przez Mikos Identity.',
        )

        await restoreSession()
      } finally {
        url.searchParams.delete('identity')
        window.history.replaceState(null, '', url.toString())
      }

      return
    }

    if (identity === 'unlinked') {
      sessionStorage.setItem(
        'mikossocial-identity-error',
        'Najpierw połącz konto MikosSocial z Mikos Identity.',
      )

      url.searchParams.delete('identity')
      window.history.replaceState(null, '', url.toString())
    }

    await restoreSession()
  })().finally(() => {
    startupPromise = null
  })

  return startupPromise
}

export default function App() {
  const initialized = useAuthStore(state => state.initialized)
  const user = useAuthStore(state => state.user)
  const sessionId = useAuthStore(state => state.sessionId)
  const [failed, setFailed] = useState(false)

  function initialize() {
    void initializeSession().catch(() => {
      if (!useAuthStore.getState().initialized) {
        setFailed(true)
      }
    })
  }

  useEffect(() => {
    initialize()

    function onStorage(event: StorageEvent) {
      if (event.key === 'mikossocial-session-event') {
        window.location.reload()
      }
    }

    window.addEventListener('storage', onStorage)

    return () => {
      window.removeEventListener('storage', onStorage)
    }
  }, [])

  if (!initialized) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-6">
        <Logo />

        {failed ? (
          <>
            <p className="text-[var(--muted)]">
              Nie udało się połączyć z serwerem.
            </p>

            <button
              className="ms-button ms-primary"
              onClick={() => {
                setFailed(false)
                initialize()
              }}
            >
              Spróbuj ponownie
            </button>
          </>
        ) : (
          <LoaderCircle
            size={32}
            className="animate-spin text-[var(--brand)]"
          />
        )}
      </main>
    )
  }

  const linking =
    new URLSearchParams(window.location.search)
      .get('identity') === 'link'

  if (linking) {
    if (!user) {
      return (
        <main className="flex min-h-screen flex-col items-center justify-center gap-5 p-6">
          <Logo />

          <p className="text-center text-[var(--muted)]">
            Sesja wygasła. Zaloguj się i rozpocznij
            łączenie kont ponownie.
          </p>

          <button
            className="ms-button ms-primary"
            onClick={() => window.location.replace('/')}
          >
            Wróć do logowania
          </button>
        </main>
      )
    }

    return <IdentityConfirmation key={`${user.id}:${sessionId}`} />
  }

  return user
    ? (
      <SocialQueryProvider key={`${user.id}:${sessionId}`}>
        <FeedPage />
      </SocialQueryProvider>
    )
    : <AuthPage />
}
