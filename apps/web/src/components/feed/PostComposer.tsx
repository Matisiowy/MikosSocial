import { useState } from 'react'
import type { FormEvent } from 'react'

import {
  Image,
  Video,
  Smile,
  Globe,
  Users,
  Lock,
  LoaderCircle,
} from 'lucide-react'

import {
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import { Avatar } from '../ui/Avatar'
import { useAuthStore } from '../../stores/auth.store'

import {
  createPost,
  getSocialError,
} from '../../api/social'

import type { Visibility } from '../../types/social'

const MAX_LENGTH = 10000

export function PostComposer() {
  const user = useAuthStore(state => state.user)
  const name = user?.profile?.displayName ?? user?.username ?? 'M'

  const queryClient = useQueryClient()

  const [content, setContent] = useState('')
  const [visibility, setVisibility] =
    useState<Visibility>('PUBLIC')

  const publish = useMutation({
    mutationFn: createPost,
    onSuccess: async () => {
      setContent('')

      await queryClient.invalidateQueries({
        queryKey: ['social', 'feed'],
      })
    },
  })

  const VisibilityIcon =
    visibility === 'PUBLIC'
      ? Globe
      : visibility === 'FRIENDS'
        ? Users
        : Lock

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()

    const text = content.trim()

    if (
      !text ||
      text.length > MAX_LENGTH ||
      publish.isPending
    ) {
      return
    }

    publish.mutate({
      content: text,
      visibility,
    })
  }

  return (
    <form
      onSubmit={submit}
      className="ms-card p-4"
    >
      <div className="flex items-center gap-3">
        <Avatar
          name={name}
          src={user?.profile?.avatarUrl}
          size={44}
        />

        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">
            {name}
          </p>

          <div className="mt-1 flex w-fit items-center gap-1 rounded-md bg-[var(--surface-hover)] px-2 py-1">
            <VisibilityIcon size={14} />

            <select
              aria-label="Widoczność posta"
              value={visibility}
              disabled={publish.isPending}
              onChange={event => {
                setVisibility(
                  event.target.value as Visibility,
                )
              }}
              className="bg-transparent text-xs font-medium"
            >
              <option value="PUBLIC">
                Publiczny
              </option>

              <option value="FRIENDS">
                Znajomi
              </option>

              <option value="PRIVATE">
                Tylko ja
              </option>
            </select>
          </div>
        </div>
      </div>

      <textarea
        aria-label="Treść posta"
        value={content}
        maxLength={MAX_LENGTH}
        disabled={publish.isPending}
        onChange={event => {
          setContent(event.target.value)
          if (publish.isError) publish.reset()
        }}
        placeholder={`Co u Ciebie słychać, ${name.split(' ')[0]}?`}
        className="mt-4 min-h-28 w-full resize-y rounded-xl bg-[var(--surface-hover)] p-4 outline-none placeholder:text-[var(--muted)] focus:ring-2 focus:ring-[var(--brand)]"
      />

      {visibility === 'FRIENDS' && (
        <p className="mt-2 text-xs text-[var(--muted)]">
          Do czasu uruchomienia wspólnej listy
          znajomych ten post będzie widoczny
          tylko dla Ciebie.
        </p>
      )}

      {publish.isError && (
        <p
          role="alert"
          className="mt-3 text-sm text-[var(--danger)]"
        >
          {getSocialError(publish.error)}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="text-xs text-[var(--muted)]">
          {content.length} / {MAX_LENGTH}
        </span>

        <button
          type="submit"
          disabled={
            !content.trim() ||
            publish.isPending
          }
          className="ms-button ms-primary flex items-center gap-2"
        >
          {publish.isPending && (
            <LoaderCircle
              size={17}
              className="animate-spin"
            />
          )}

          {publish.isPending
            ? 'Publikowanie...'
            : 'Opublikuj'}
        </button>
      </div>

      <div className="my-3 border-t border-[var(--border)]" />

      <div className="grid grid-cols-3 gap-1">
        <button
          type="button"
          disabled
          title="Filmy pojawią się w kolejnej aktualizacji"
          className="flex items-center justify-center gap-2 rounded-lg py-3 text-sm text-[var(--muted)]"
        >
          <Video size={23} className="text-red-500" />
          <span>Film</span>
        </button>

        <button
          type="button"
          disabled
          title="Zdjęcia pojawią się w kolejnej aktualizacji"
          className="flex items-center justify-center gap-2 rounded-lg py-3 text-sm text-[var(--muted)]"
        >
          <Image size={23} className="text-green-500" />
          <span>Zdjęcie</span>
        </button>

        <button
          type="button"
          disabled
          title="Aktywności pojawią się później"
          className="flex items-center justify-center gap-2 rounded-lg py-3 text-sm text-[var(--muted)]"
        >
          <Smile size={23} className="text-yellow-500" />
          <span>Aktywność</span>
        </button>
      </div>
    </form>
  )
}
