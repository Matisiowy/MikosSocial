import { useState } from 'react'
import { Globe, Users, Settings } from 'lucide-react'

import { Navbar } from '../../components/navigation/Navbar'
import type { Section } from '../../components/navigation/Navbar'
import { Sidebar } from '../../components/navigation/Sidebar'
import { Contacts } from '../../components/navigation/Contacts'
import { PostComposer } from '../../components/feed/PostComposer'
import { Avatar } from '../../components/ui/Avatar'
import { ThemeToggle } from '../../components/ui/ThemeToggle'
import { IdentitySettings } from '../../components/settings/IdentitySettings'
import { useAuthStore } from '../../stores/auth.store'

export function FeedPage() {
  const [section, navigate] = useState<Section>('home')
  const user = useAuthStore(state => state.user)
  const name = user?.profile?.displayName ?? user?.username ?? 'M'

  return (
    <div className="min-h-screen">
      <Navbar section={section} navigate={navigate} />

      <div className="mx-auto grid max-w-[1800px] grid-cols-1 gap-6 px-3 py-5 lg:grid-cols-[260px_minmax(0,1fr)] xl:grid-cols-[280px_minmax(0,1fr)_280px]">

        <Sidebar section={section} navigate={navigate} />

        <main className="mx-auto flex w-full max-w-[680px] flex-col gap-4">

          {section === 'home' && (
            <>
              <PostComposer />

              <article className="ms-card overflow-hidden">
                <div className="flex items-center gap-3 p-4">
                  <img
                    src="/mikossocial.svg"
                    alt=""
                    className="h-11 w-11 rounded-full"
                  />

                  <div>
                    <h2 className="font-semibold">MikosSocial</h2>
                    <div className="flex items-center gap-1 text-xs text-[var(--muted)]">
                      Ogłoszenie aplikacji · <Globe size={12} />
                    </div>
                  </div>
                </div>

                <div className="px-4 pb-4 leading-relaxed">
                  Witaj w MikosSocial! 💜
                  <br /><br />
                  Budujemy niezależną platformę społecznościową,
                  na której możesz dzielić się swoim światem
                  i pozostać w kontakcie ze znajomymi.
                </div>

                <div className="flex aspect-[2/1] flex-col items-center justify-center gap-4 bg-gradient-to-br from-[#4d3bc7] to-[#8979ff] p-8 text-center text-white">
                  <img
                    src="/mikossocial.svg"
                    alt=""
                    className="h-16 w-16"
                  />

                  <h2 className="text-4xl font-bold tracking-tight sm:text-5xl">
                    mikossocial.
                  </h2>

                  <p>Connect freely. Share your world.</p>
                </div>

                <div className="p-4 text-sm text-[var(--muted)]">
                  Witaj w wersji pre-alpha 0.1.0
                </div>
              </article>

              <p className="py-5 text-center text-sm text-[var(--muted)]">
                To początek Twojej tablicy aktualności.
              </p>
            </>
          )}

          {section === 'profile' && (
            <section className="ms-card overflow-hidden">
              <div className="h-48 bg-gradient-to-r from-[#4d3bc7] to-[#8979ff]" />

              <div className="px-6 pb-6">
                <div className="-mt-12 w-fit rounded-full border-4 border-[var(--surface)]">
                  <Avatar name={name} src={user?.profile?.avatarUrl} size={100} />
                </div>

                <h1 className="mt-4 text-3xl font-bold">{name}</h1>
                <p className="text-[var(--muted)]">@{user?.username}</p>

                {user?.profile?.bio && (
                  <p className="mt-4">{user.profile.bio}</p>
                )}

                <div className="mt-5 border-t border-[var(--border)] pt-5">
                  <h2 className="font-semibold">Informacje</h2>
                  <p className="mt-2 text-sm text-[var(--muted)]">
                    Wkrótce będzie można edytować profil i dodawać zdjęcia.
                  </p>
                </div>
              </div>
            </section>
          )}

          {section === 'friends' && (
            <section className="ms-card p-10 text-center">
              <Users size={40} className="mx-auto mb-4 text-[var(--brand)]" />
              <h1 className="text-2xl font-bold">Znajomi</h1>
              <p className="mt-3 text-[var(--muted)]">
                System znajomych jest w przygotowaniu.
              </p>
            </section>
          )}

          {section === 'settings' && (
            <section className="ms-card p-6">
              <div className="mb-6 flex items-center gap-3">
                <Settings size={26} />
                <h1 className="text-2xl font-bold">Ustawienia</h1>
              </div>

              <div className="flex items-center justify-between border-b border-[var(--border)] py-4">
                <span>Motyw wyglądu</span>
                <ThemeToggle />
              </div>

              <div className="py-4">
                <p className="font-medium">Adres e-mail</p>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {user?.email}
                </p>
              </div>

              <IdentitySettings />
            </section>
          )}
        </main>

        <Contacts />
      </div>
    </div>
  )
}
