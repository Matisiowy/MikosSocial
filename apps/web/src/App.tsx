import { useEffect, useState } from 'react'
import { LoaderCircle } from 'lucide-react'
import { useAuthStore } from './stores/auth.store'
import { restoreSession } from './api/auth'
import { AuthPage } from './pages/auth/AuthPage'
import { FeedPage } from './pages/feed/FeedPage'
import { Logo } from './components/ui/Logo'

export default function App() {
  const initialized = useAuthStore(state => state.initialized)
  const user = useAuthStore(state => state.user)
  const [failed, setFailed] = useState(false)

  function initialize() {
    void restoreSession().catch(() => {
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

  return user
    ? <FeedPage key={user.id} />
    : <AuthPage />
}
