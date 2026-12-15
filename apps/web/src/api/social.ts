import { api } from './client'
import axios from 'axios'

import type {
  SocialPost,
  SocialComment,
  CursorPage,
  CreatePostInput,
  UpdatePostInput,
  CreateCommentInput,
  ReactionType,
} from '../types/social'

export async function getFeed(
  cursor?: string,
  signal?: AbortSignal,
) {
  const { data } = await api.get<CursorPage<SocialPost>>(
    '/posts/feed',
    {
      params: { limit: 20, cursor },
      signal,
    },
  )

  return data
}

export async function getPost(id: string) {
  const { data } = await api.get<SocialPost>(
    `/posts/${id}`,
  )
  return data
}

export async function createPost(input: CreatePostInput) {
  const { data } = await api.post<SocialPost>(
    '/posts',
    input,
  )
  return data
}

export async function updatePost(
  id: string,
  input: UpdatePostInput,
) {
  const { data } = await api.patch<SocialPost>(
    `/posts/${id}`,
    input,
  )
  return data
}

export async function deletePost(id: string) {
  await api.delete(`/posts/${id}`)
}

export async function getComments(
  postId: string,
  cursor?: string,
  parentId?: string,
  signal?: AbortSignal,
) {
  const path = parentId
    ? `/posts/${postId}/comments/${parentId}/replies`
    : `/posts/${postId}/comments`

  const { data } = await api.get<CursorPage<SocialComment>>(
    path,
    {
      params: { limit: 20, cursor },
      signal,
    },
  )

  return data
}

export async function createComment(
  postId: string,
  input: CreateCommentInput,
) {
  const { data } = await api.post<SocialComment>(
    `/posts/${postId}/comments`,
    input,
  )
  return data
}

export async function updateComment(
  id: string,
  content: string,
) {
  const { data } = await api.patch<SocialComment>(
    `/comments/${id}`,
    { content },
  )
  return data
}

export async function deleteComment(id: string) {
  await api.delete(`/comments/${id}`)
}

export async function setReaction(
  postId: string,
  type: ReactionType,
) {
  await api.put(`/posts/${postId}/reaction`, { type })
}

export async function removeReaction(postId: string) {
  await api.delete(`/posts/${postId}/reaction`)
}

export function getSocialError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    switch (error.response?.status) {
      case 400:
        return 'Sprawdź poprawność wprowadzonych danych.'
      case 401:
        return 'Sesja wygasła. Zaloguj się ponownie.'
      case 403:
      case 404:
        return 'Ta treść nie jest już dostępna.'
      case 409:
        return 'Wystąpił konflikt. Spróbuj ponownie.'
      case 429:
        return 'Zbyt wiele operacji. Odczekaj chwilę.'
    }

    if (!error.response) {
      return 'Brak połączenia z serwerem.'
    }
  }

  return 'Nie udało się wykonać operacji.'
}
