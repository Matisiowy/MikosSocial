import { useEffect, useRef } from 'react'
import { LoaderCircle, RefreshCw, Newspaper } from 'lucide-react'
import { useInfiniteQuery } from '@tanstack/react-query'

import { getFeed, getSocialError } from '../../api/social'
import { PostCard } from './PostCard'

export function NewsFeed() {
  const sentinel = useRef<HTMLDivElement>(null)

  const {
    data,
    error,
    isPending,
    isError,
    isFetching,
    isFetchingNextPage,
    isFetchNextPageError,
    hasNextPage,
    fetchNextPage,
    refetch,
  } = useInfiniteQuery({
    queryKey: ['social', 'feed'],
    initialPageParam: undefined as string | undefined,

    queryFn: ({ pageParam, signal }) =>
      getFeed(pageParam, signal),

    getNextPageParam: lastPage =>
      lastPage.hasMore
        ? lastPage.nextCursor ?? undefined
        : undefined,
  })

  useEffect(() => {
    const element = sentinel.current

    if (
      !element ||
      !hasNextPage ||
      isFetching ||
      isFetchNextPageError
    ) {
      return
    }

    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          void fetchNextPage()
        }
      },
      { rootMargin: '250px' },
    )

    observer.observe(element)

    return () => observer.disconnect()
  }, [
    hasNextPage,
    isFetching,
    isFetchNextPageError,
    fetchNextPage,
  ])

  const posts = data
    ? Array.from(
        new Map(
          data.pages
            .flatMap(page => page.items)
            .map(post => [post.id, post]),
        ).values(),
      )
    : []

  if (isPending) {
    return (
      <div className="ms-card flex justify-center p-8">
        <LoaderCircle
          size={28}
          className="animate-spin text-[var(--brand)]"
        />
      </div>
    )
  }

  if (isError && !isFetchNextPageError) {
    return (
      <div className="ms-card space-y-4 p-6 text-center">
        <p role="alert" className="text-[var(--danger)]">
          {getSocialError(error)}
        </p>

        <button
          onClick={() => void refetch()}
          className="ms-button ms-secondary"
        >
          Spróbuj ponownie
        </button>
      </div>
    )
  }

  return (
    <>
      <div className="flex items-center justify-between px-1">
        <h2 className="font-semibold">
          Aktualności
        </h2>

        <button
          type="button"
          disabled={isFetching}
          aria-label="Odśwież aktualności"
          onClick={() => void refetch()}
          className="rounded-full p-2 text-[var(--muted)] hover:bg-[var(--surface-hover)]"
        >
          <RefreshCw
            size={18}
            className={isFetching ? 'animate-spin' : ''}
          />
        </button>
      </div>

      {posts.length === 0 && (
        <div className="ms-card p-10 text-center">
          <Newspaper
            size={44}
            className="mx-auto mb-4 text-[var(--brand)]"
          />

          <h2 className="text-xl font-semibold">
            Twoja tablica jest jeszcze pusta
          </h2>

          <p className="mt-2 text-sm text-[var(--muted)]">
            Opublikuj pierwszy post i rozpocznij rozmowę.
          </p>
        </div>
      )}

      {posts.map(post => (
        <PostCard key={post.id} post={post} />
      ))}

      <div ref={sentinel} aria-hidden="true" />

      {isFetchingNextPage && (
        <LoaderCircle
          size={24}
          className="mx-auto animate-spin text-[var(--brand)]"
        />
      )}

      {hasNextPage && !isFetchingNextPage && (
        <button
          type="button"
          disabled={isFetching}
          onClick={() => void fetchNextPage()}
          className="ms-button ms-secondary"
        >
          {isFetchNextPageError
            ? 'Ponów pobieranie'
            : 'Załaduj więcej'}
        </button>
      )}

      {!hasNextPage && posts.length > 0 && (
        <p className="py-5 text-center text-sm text-[var(--muted)]">
          Jesteś na bieżąco!
        </p>
      )}
    </>
  )
}
