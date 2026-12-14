import { Users } from 'lucide-react'

export function Contacts() {
  return (
    <aside className="sticky top-20 hidden h-fit xl:block">
      <h2 className="mb-4 text-lg font-semibold text-[var(--muted)]">
        Kontakty
      </h2>

      <div className="flex flex-col items-center gap-3 rounded-lg p-5 text-center text-[var(--muted)]">
        <Users size={30} />
        <p className="text-sm">
          Lista znajomych pojawi się tutaj po uruchomieniu funkcji społecznościowych.
        </p>
      </div>

      <div className="my-4 border-t border-[var(--border)]" />

      <h2 className="mb-3 font-semibold text-[var(--muted)]">
        MikosSocial
      </h2>

      <p className="text-sm leading-6 text-[var(--muted)]">
        Niezależna platforma społecznościowa.
        Tworzona z myślą o otwartym internecie.
      </p>
    </aside>
  )
}
