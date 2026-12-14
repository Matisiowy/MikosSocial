import { useState } from 'react'
import {
  Home, Users, MessageCircle, Bell,
  Search, ChevronDown, LogOut, Settings,
} from 'lucide-react'

import { Logo } from '../ui/Logo'
import { Avatar } from '../ui/Avatar'
import { ThemeToggle } from '../ui/ThemeToggle'
import { useAuthStore } from '../../stores/auth.store'
import { logout } from '../../api/auth'
import { getApiError } from '../../api/client'

export type Section = 'home' | 'profile' | 'friends' | 'settings'

interface NavbarProps {
  section: Section
  navigate: (section: Section) => void
}

export function Navbar({ section, navigate }: NavbarProps) {
  const user = useAuthStore(state => state.user)
  const [menu, setMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const name = user?.profile?.displayName ?? user?.username ?? 'M'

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
    <header className="sticky top-0 z-50 grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 border-b border-[var(--border)] bg-[var(--surface)] px-4">

      <div className="flex items-center gap-3">
        <button onClick={() => navigate('home')} aria-label="Strona główna">
          <Logo compact />
        </button>

        <div className="hidden items-center gap-2 rounded-full bg-[var(--surface-hover)] px-4 py-3 text-[var(--muted)] lg:flex">
          <Search size={18} />
          <input
            disabled
            placeholder="Szukaj w MikosSocial"
            aria-label="Wyszukiwarka w przygotowaniu"
            className="w-44 bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      <nav className="flex h-full items-center gap-1 sm:gap-3">
        {[
          { id: 'home', icon: Home, label: 'Aktualności' },
          { id: 'friends', icon: Users, label: 'Znajomi' },
        ].map(item => (
          <button
            key={item.id}
            title={item.label}
            aria-label={item.label}
            onClick={() => navigate(item.id as Section)}
            className={`flex h-full w-14 items-center justify-center border-b-[3px] sm:w-24 lg:w-32 ${
              section === item.id
                ? 'border-[var(--brand)] text-[var(--brand)]'
                : 'border-transparent text-[var(--muted)] hover:bg-[var(--surface-hover)]'
            }`}
          >
            <item.icon size={25} />
          </button>
        ))}
      </nav>

      <div className="flex items-center justify-end gap-2">
        <a
          href="https://chat.mikrusmusic.pl"
          target="_blank"
          rel="noopener noreferrer"
          className="ms-icon-button hidden sm:inline-flex"
          title="Otwórz MikosChat"
          aria-label="Otwórz MikosChat"
        >
          <MessageCircle size={21} />
        </a>

        <button
          disabled
          className="ms-icon-button hidden sm:inline-flex"
          title="Powiadomienia w przygotowaniu"
          aria-label="Powiadomienia w przygotowaniu"
        >
          <Bell size={21} />
        </button>

        <div className="relative">
          <button
            className="relative flex items-center"
            onClick={() => setMenu(!menu)}
            aria-label="Menu konta"
            aria-expanded={menu}
          >
            <Avatar name={name} src={user?.profile?.avatarUrl} />
            <span className="absolute -bottom-1 -right-1 rounded-full bg-[var(--surface-hover)] p-0.5">
              <ChevronDown size={12} />
            </span>
          </button>

          {menu && (
            <>
              <button
                className="fixed inset-0 z-10 cursor-default"
                aria-label="Zamknij menu"
                onClick={() => setMenu(false)}
              />

              <div className="ms-card absolute right-0 top-12 z-20 w-72 p-3">
                <button
                  className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-[var(--surface-hover)]"
                  onClick={() => {
                    navigate('profile')
                    setMenu(false)
                  }}
                >
                  <Avatar name={name} src={user?.profile?.avatarUrl} />
                  <div className="min-w-0">
                    <div className="truncate font-semibold">{name}</div>
                    <div className="text-sm text-[var(--muted)]">
                      Zobacz swój profil
                    </div>
                  </div>
                </button>

                <div className="my-2 border-t border-[var(--border)]" />

                <button
                  className="flex w-full items-center gap-3 rounded-lg p-3 hover:bg-[var(--surface-hover)]"
                  onClick={() => {
                    navigate('settings')
                    setMenu(false)
                  }}
                >
                  <Settings size={22} />
                  Ustawienia
                </button>

                <div className="flex items-center gap-3 p-3">
                  <ThemeToggle />
                  <span>Motyw wyglądu</span>
                </div>

                <button
                  disabled={busy}
                  onClick={handleLogout}
                  className="flex w-full items-center gap-3 rounded-lg p-3 hover:bg-[var(--surface-hover)]"
                >
                  <LogOut size={22} />
                  Wyloguj się
                </button>

                {error && (
                  <p role="alert" className="p-2 text-sm text-[var(--danger)]">
                    {error}
                  </p>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  )
}
