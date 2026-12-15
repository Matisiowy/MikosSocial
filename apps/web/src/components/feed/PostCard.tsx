import { CommentSection } from './CommentSection'
import { useState } from 'react'

import {
  Globe,
  Users,
  Lock,
  MoreHorizontal,
  MessageCircle,
  Pencil,
  Trash2,
} from 'lucide-react'

import {
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import { Avatar } from '../ui/Avatar'
import { ReactionPicker } from './ReactionPicker'
import { useAuthStore } from '../../stores/auth.store'

import {
  updatePost,
  deletePost,
  setReaction,
  removeReaction,
  getSocialError,
} from '../../api/social'

import type {
  SocialPost,
  Visibility,
  ReactionType,
} from '../../types/social'

interface Props {
  post: SocialPost
}

export function PostCard({ post }: Props) {
  const user = useAuthStore(state => state.user)
  const queryClient = useQueryClient()

  const [commentsOpen, setCommentsOpen] = useState(false)
  const [menu, setMenu] = useState(false)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(post.content)
  const [visibility, setVisibility] =
    useState<Visibility>(post.visibility)

  const isOwner = user?.id === post.authorId
  const name =
    post.author.profile?.displayName ??
    post.author.username

  const selected = post.reactions[0]?.type ?? null

  const VisibilityIcon =
    post.visibility === 'PUBLIC'
      ? Globe
      : post.visibility === 'FRIENDS'
        ? Users
        : Lock

  const visibilityLabel =
    post.visibility === 'PUBLIC'
      ? 'Publiczny'
      : post.visibility === 'FRIENDS'
        ? 'Znajomi'
        : 'Tylko ja'

  async function refresh() {
    await queryClient.invalidateQueries({
      queryKey: ['social', 'feed'],
    })
  }

  const reaction = useMutation({
    mutationFn: (type: ReactionType | null) =>
      type
        ? setReaction(post.id, type)
        : removeReaction(post.id),
    onSuccess: refresh,
  })

  const update = useMutation({
    mutationFn: () =>
      updatePost(post.id, {
        content: draft.trim(),
        visibility,
      }),
    onSuccess: async () => {
      setEditing(false)
      await refresh()
    },
  })

  const remove = useMutation({
    mutationFn: () => deletePost(post.id),
    onSuccess: refresh,
  })

  const error =
    reaction.error ??
    update.error ??
    remove.error

  const busy =
    reaction.isPending ||
    update.isPending ||
    remove.isPending

  return (
    <article className="ms-card min-w-0">
      <header className="flex items-start gap-3 p-4">
        <Avatar
          name={name}
          src={post.author.profile?.avatarUrl}
          size={44}
        />

        <div className="min-w-0 flex-1">
          <h2 className="truncate font-semibold">
            {name}
          </h2>

          <div className="flex flex-wrap items-center gap-1 text-xs text-[var(--muted)]">
            <time dateTime={post.createdAt}>
              {new Date(post.createdAt).toLocaleString('pl-PL')}
            </time>

            <span>·</span>

            <span
              title={visibilityLabel}
              className="inline-flex items-center gap-1"
            >
              <VisibilityIcon size={13} />
              {visibilityLabel}
            </span>

            {post.editedAt && (
              <span>· Edytowano</span>
            )}
          </div>
        </div>

        {isOwner && (
          <div className="relative">
            <button
              type="button"
              aria-label="Opcje posta"
              aria-expanded={menu}
              disabled={busy}
              onClick={() => setMenu(!menu)}
              className="rounded-full p-2 hover:bg-[var(--surface-hover)]"
            >
              <MoreHorizontal size={22} />
            </button>

            {menu && (
              <div className="absolute right-0 top-full z-20 w-48 rounded-xl border border-[var(--border)] bg-[var(--surface)] p-1 shadow-xl">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(post.content)
                    setVisibility(post.visibility)
                    setEditing(true)
                    setMenu(false)
                  }}
                  className="flex w-full items-center gap-3 rounded-lg p-3 text-left hover:bg-[var(--surface-hover)]"
                >
                  <Pencil size={17} />
                  Edytuj post
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMenu(false)

                    if (window.confirm('Usunąć ten post?')) {
                      remove.mutate()
                    }
                  }}
                  className="flex w-full items-center gap-3 rounded-lg p-3 text-left text-[var(--danger)] hover:bg-[var(--surface-hover)]"
                >
                  <Trash2 size={17} />
                  Usuń post
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {editing ? (
        <form
          className="space-y-3 px-4 pb-4"
          onSubmit={event => {
            event.preventDefault()

            if (draft.trim() && !busy) {
              update.mutate()
            }
          }}
        >
          <textarea
            aria-label="Edytuj treść posta"
            value={draft}
            maxLength={10000}
            disabled={busy}
            onChange={event => setDraft(event.target.value)}
            className="ms-input min-h-32 resize-y"
          />

          <select
            aria-label="Widoczność posta"
            value={visibility}
            disabled={busy}
            onChange={event => {
              setVisibility(event.target.value as Visibility)
            }}
            className="ms-input"
          >
            <option value="PUBLIC">Publiczny</option>
            <option value="FRIENDS">Znajomi</option>
            <option value="PRIVATE">Tylko ja</option>
          </select>

          {visibility === 'FRIENDS' && (
            <p className="text-xs text-[var(--muted)]">
              Obecnie widoczny tylko dla Ciebie.
            </p>
          )}

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setEditing(false)
                update.reset()
              }}
              className="ms-button ms-secondary"
            >
              Anuluj
            </button>

            <button
              type="submit"
              disabled={!draft.trim() || busy}
              className="ms-button ms-primary"
            >
              Zapisz
            </button>
          </div>
        </form>
      ) : (
        <div className="whitespace-pre-wrap break-words px-4 pb-4 leading-relaxed">
          {post.content}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="px-4 pb-3 text-sm text-[var(--danger)]"
        >
          {getSocialError(error)}
        </p>
      )}

      <div className="mx-4 flex items-center justify-between border-b border-[var(--border)] pb-3 text-sm text-[var(--muted)]">
        <span>
          {post._count.reactions > 0 && '👍 '}
          {post._count.reactions} reakcji
        </span>

        <button
          type="button"
          aria-expanded={commentsOpen}
          onClick={() => setCommentsOpen(!commentsOpen)}
          className="hover:underline"
        >
          {post._count.comments} komentarzy
        </button>
      </div>

      <div className="flex gap-1 px-3 py-1">
        <ReactionPicker
          selected={selected}
          disabled={busy}
          onChange={type => reaction.mutate(type)}
        />

        <button
          type="button"
          aria-expanded={commentsOpen}
          onClick={() => setCommentsOpen(!commentsOpen)}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg py-3 text-sm font-semibold text-[var(--muted)]"
        >
          <MessageCircle size={20} />
          Komentarz
        </button>
      </div>
      {commentsOpen && (
        <CommentSection postId={post.id} />
      )}
    </article>
  )
}
