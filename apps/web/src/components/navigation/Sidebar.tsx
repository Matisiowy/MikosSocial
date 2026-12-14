import {
  Home, Users, MessageCircle,
  Bookmark, Settings, UsersRound,
} from 'lucide-react'

import { Avatar } from '../ui/Avatar'
import { useAuthStore } from '../../stores/auth.store'
import type { Section } from './Navbar'

interface SidebarProps {
  section: Section
  navigate: (section: Section) => void
}

export function Sidebar({ section, navigate }: SidebarProps) {
  const user = useAuthStore(state => state.user)
  const name = user?.profile?.displayName ?? user?.username ?? 'M'

  const items = [
    { id: 'home', label: 'Aktualności', icon: Home },
    { id: 'friends', label: 'Znajomi', icon: Users },
    { id: 'settings', label: 'Ustawienia', icon: Settings },
  ] as const

  return (
    <aside className="sticky top-20 hidden h-fit w-full flex-col gap-1 lg:flex">
      <button
        onClick={() => navigate('profile')}
        className="flex items-center gap-3 rounded-lg p-3 text-left font-semibold hover:bg-[var(--surface-hover)]"
      >
        <Avatar name={name} src={user?.profile?.avatarUrl} />
        <span className="truncate">{name}</span>
      </button>

      {items.map(item => (
        <button
          key={item.id}
          onClick={() => navigate(item.id)}
          className={`flex items-center gap-4 rounded-lg p-3 text-left font-medium hover:bg-[var(--surface-hover)] ${
            section === item.id ? 'bg-[var(--surface-hover)]' : ''
          }`}
        >
          <item.icon size={26} className="text-[var(--brand)]" />
          {item.label}
        </button>
      ))}

      <a
        href="https://chat.mikrusmusic.pl"
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center gap-4 rounded-lg p-3 font-medium hover:bg-[var(--surface-hover)]"
      >
        <MessageCircle size={26} className="text-[var(--brand)]" />
        MikosChat
      </a>

      <button disabled className="flex items-center gap-4 p-3 text-left">
        <UsersRound size={26} />
        Grupy
      </button>

      <button disabled className="flex items-center gap-4 p-3 text-left">
        <Bookmark size={26} />
        Zapisane
      </button>

      <div className="my-3 border-t border-[var(--border)]" />

      <p className="px-3 text-xs leading-6 text-[var(--muted)]">
        MikosSocial · Open Source<br />
        Pre-alpha 0.1.0 · © 2026
      </p>
    </aside>
  )
}
