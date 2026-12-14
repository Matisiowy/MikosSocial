import { Image, Video, Smile } from 'lucide-react'
import { Avatar } from '../ui/Avatar'
import { useAuthStore } from '../../stores/auth.store'

export function PostComposer() {
  const user = useAuthStore(state => state.user)
  const name = user?.profile?.displayName ?? user?.username ?? 'M'

  return (
    <section className="ms-card p-4">
      <div className="flex items-center gap-3">
        <Avatar name={name} src={user?.profile?.avatarUrl} />

        <button
          disabled
          title="Publikowanie postów w przygotowaniu"
          className="flex-1 rounded-full bg-[var(--surface-hover)] px-5 py-3 text-left text-[var(--muted)]"
        >
          Co u Ciebie słychać, {name.split(' ')[0]}?
        </button>
      </div>

      <div className="my-3 border-t border-[var(--border)]" />

      <div className="grid grid-cols-3 gap-1">
        <button disabled className="flex items-center justify-center gap-2 rounded-lg py-3 text-sm text-[var(--muted)]">
          <Video size={23} className="text-red-500" />
          <span>Film</span>
        </button>

        <button disabled className="flex items-center justify-center gap-2 rounded-lg py-3 text-sm text-[var(--muted)]">
          <Image size={23} className="text-green-500" />
          <span>Zdjęcie</span>
        </button>

        <button disabled className="flex items-center justify-center gap-2 rounded-lg py-3 text-sm text-[var(--muted)]">
          <Smile size={23} className="text-yellow-500" />
          <span>Aktywność</span>
        </button>
      </div>
    </section>
  )
}
