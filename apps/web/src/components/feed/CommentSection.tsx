import { useState } from 'react'

import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query'

import {
  Send,
  LoaderCircle,
  Pencil,
  Trash2,
} from 'lucide-react'

import { Avatar } from '../ui/Avatar'
import { useAuthStore } from '../../stores/auth.store'

import {
  getComments,
  createComment,
  updateComment,
  deleteComment,
  getSocialError,
} from '../../api/social'

import type { SocialComment } from '../../types/social'

interface ThreadProps {
  postId: string
  parentId?: string
}

function CommentComposer({
  postId,
  parentId,
}: ThreadProps) {
  const user = useAuthStore(state => state.user)
  const queryClient = useQueryClient()
  const [content, setContent] = useState('')

  const publish = useMutation({
    mutationFn: () =>
      createComment(postId, {
        content: content.trim(),
        parentId,
      }),

    onSuccess: async () => {
      setContent('')

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ['social', 'comments', postId],
        }),
        queryClient.invalidateQueries({
          queryKey: ['social', 'feed'],
        }),
      ])
    },
  })

  return (
    <form
      className="flex items-start gap-2"
      onSubmit={event => {
        event.preventDefault()

        if (content.trim() && !publish.isPending) {
          publish.mutate()
        }
      }}
    >
      <Avatar
        name={
          user?.profile?.displayName ??
          user?.username ??
          'M'
        }
        src={user?.profile?.avatarUrl}
        size={32}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-end gap-2 rounded-2xl bg-[var(--surface-hover)] p-2">
          <textarea
            aria-label={
              parentId
                ? 'Treść odpowiedzi'
                : 'Treść komentarza'
            }
            rows={2}
            maxLength={2000}
            value={content}
            disabled={publish.isPending}
            onChange={event => {
              setContent(event.target.value)

              if (publish.isError) {
                publish.reset()
              }
            }}
            placeholder={
              parentId
                ? 'Napisz odpowiedź...'
                : 'Napisz komentarz...'
            }
            className="min-w-0 flex-1 resize-y bg-transparent p-1 text-sm outline-none placeholder:text-[var(--muted)]"
          />

          <button
            type="submit"
            aria-label="Wyślij"
            disabled={
              !content.trim() ||
              publish.isPending
            }
            className="rounded-full p-2 text-[var(--brand)] disabled:opacity-40"
          >
            {publish.isPending
              ? <LoaderCircle size={18} className="animate-spin" />
              : <Send size={18} />}
          </button>
        </div>

        {publish.isError && (
          <p
            role="alert"
            className="mt-1 text-xs text-[var(--danger)]"
          >
            {getSocialError(publish.error)}
          </p>
        )}
      </div>
    </form>
  )
}

function CommentItem({
  comment,
}: {
  comment: SocialComment
}) {
  const user = useAuthStore(state => state.user)
  const queryClient = useQueryClient()

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(comment.content)
  const [repliesOpen, setRepliesOpen] = useState(false)

  const isOwner = user?.id === comment.authorId

  const name =
    comment.author.profile?.displayName ??
    comment.author.username

  async function refresh() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: [
          'social',
          'comments',
          comment.postId,
        ],
      }),
      queryClient.invalidateQueries({
        queryKey: ['social', 'feed'],
      }),
    ])
  }

  const update = useMutation({
    mutationFn: () =>
      updateComment(comment.id, draft.trim()),

    onSuccess: async () => {
      setEditing(false)
      await refresh()
    },
  })

  const remove = useMutation({
    mutationFn: () => deleteComment(comment.id),
    onSuccess: refresh,
  })

  const busy = update.isPending || remove.isPending
  const error = update.error ?? remove.error

  return (
    <div className="flex items-start gap-2">
      <Avatar
        name={name}
        src={comment.author.profile?.avatarUrl}
        size={32}
      />

      <div className="min-w-0 flex-1">
        <div className="rounded-2xl bg-[var(--surface-hover)] px-3 py-2">
          <p className="text-sm font-semibold">
            {name}
          </p>

          {editing ? (
            <form
              className="mt-2 space-y-2"
              onSubmit={event => {
                event.preventDefault()

                if (draft.trim() && !busy) {
                  update.mutate()
                }
              }}
            >
              <textarea
                aria-label="Edytuj komentarz"
                value={draft}
                maxLength={2000}
                disabled={busy}
                onChange={event => {
                  setDraft(event.target.value)
                }}
                className="ms-input min-h-20 resize-y text-sm"
              />

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setEditing(false)
                    update.reset()
                  }}
                  className="ms-button ms-secondary text-xs"
                >
                  Anuluj
                </button>

                <button
                  type="submit"
                  disabled={!draft.trim() || busy}
                  className="ms-button ms-primary text-xs"
                >
                  Zapisz
                </button>
              </div>
            </form>
          ) : (
            <p className="whitespace-pre-wrap break-words text-sm">
              {comment.content}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3 px-2 py-1 text-xs text-[var(--muted)]">
          <time dateTime={comment.createdAt}>
            {new Date(comment.createdAt).toLocaleString('pl-PL')}
          </time>

          {comment.editedAt && (
            <span>Edytowano</span>
          )}

          {!comment.parentId && (
            <button
              type="button"
              aria-expanded={repliesOpen}
              onClick={() => {
                setRepliesOpen(!repliesOpen)
              }}
              className="font-semibold hover:underline"
            >
              {repliesOpen
                ? 'Ukryj odpowiedzi'
                : 'Odpowiedz'}
            </button>
          )}

          {isOwner && !editing && (
            <>
              <button
                type="button"
                disabled={busy}
                aria-label="Edytuj komentarz"
                title="Edytuj komentarz"
                onClick={() => {
                  setDraft(comment.content)
                  setEditing(true)
                }}
                className="hover:text-[var(--brand)]"
              >
                <Pencil size={14} />
              </button>

              <button
                type="button"
                disabled={busy}
                aria-label="Usuń komentarz"
                title="Usuń komentarz"
                onClick={() => {
                  if (
                    window.confirm(
                      'Usunąć ten komentarz?',
                    )
                  ) {
                    remove.mutate()
                  }
                }}
                className="hover:text-[var(--danger)]"
              >
                <Trash2 size={14} />
              </button>
            </>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className="px-2 text-xs text-[var(--danger)]"
          >
            {getSocialError(error)}
          </p>
        )}

        {repliesOpen && !comment.parentId && (
          <div className="mt-3 space-y-3 border-l-2 border-[var(--border)] pl-3">
            <CommentThread
              postId={comment.postId}
              parentId={comment.id}
            />
          </div>
        )}
      </div>
    </div>
  )
}

function CommentThread({
  postId,
  parentId,
}: ThreadProps) {
  const query = useInfiniteQuery({
    queryKey: [
      'social',
      'comments',
      postId,
      parentId ?? 'root',
    ],

    initialPageParam: undefined as string | undefined,

    queryFn: ({ pageParam, signal }) =>
      getComments(
        postId,
        pageParam,
        parentId,
        signal,
      ),

    getNextPageParam: lastPage =>
      lastPage.hasMore
        ? lastPage.nextCursor ?? undefined
        : undefined,
  })

  const comments = Array.from(
    new Map(
      (query.data?.pages ?? [])
        .flatMap(page => page.items)
        .map(comment => [comment.id, comment]),
    ).values(),
  )

  return (
    <div className="space-y-3">
      {query.isPending && (
        <LoaderCircle
          size={20}
          className="mx-auto animate-spin text-[var(--brand)]"
        />
      )}

      {query.isError && !query.isFetchNextPageError ? (
        <div className="space-y-2">
          <p
            role="alert"
            className="text-sm text-[var(--danger)]"
          >
            {getSocialError(query.error)}
          </p>

          <button
            type="button"
            onClick={() => void query.refetch()}
            className="text-sm font-semibold text-[var(--brand)]"
          >
            Spróbuj ponownie
          </button>
        </div>
      ) : (
        <>
          {!query.isPending && comments.length === 0 && (
            <p className="text-sm text-[var(--muted)]">
              {parentId
                ? 'Brak odpowiedzi.'
                : 'Bądź pierwszą osobą, która skomentuje.'}
            </p>
          )}

          {comments.map(comment => (
            <CommentItem
              key={comment.id}
              comment={comment}
            />
          ))}

          {query.hasNextPage && (
            <button
              type="button"
              disabled={query.isFetching}
              onClick={() => void query.fetchNextPage()}
              className="text-sm font-semibold text-[var(--brand)]"
            >
              {query.isFetchingNextPage
                ? 'Ładowanie...'
                : query.isFetchNextPageError
                  ? 'Ponów pobieranie'
                  : 'Zobacz więcej'}
            </button>
          )}

          <CommentComposer
            postId={postId}
            parentId={parentId}
          />
        </>
      )}
    </div>
  )
}

export function CommentSection({
  postId,
}: {
  postId: string
}) {
  return (
    <section
      aria-label="Komentarze"
      className="border-t border-[var(--border)] p-4"
    >
      <CommentThread postId={postId} />
    </section>
  )
}
