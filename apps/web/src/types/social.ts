export type Visibility = 'PUBLIC' | 'FRIENDS' | 'PRIVATE'

export type ReactionType =
  | 'LIKE'
  | 'LOVE'
  | 'HAHA'
  | 'WOW'
  | 'SAD'
  | 'ANGRY'

export interface SocialAuthor {
  id: string
  username: string
  profile: {
    displayName: string
    avatarUrl: string | null
  } | null
}

export interface SocialPost {
  id: string
  authorId: string
  content: string
  visibility: Visibility
  createdAt: string
  updatedAt: string
  editedAt: string | null
  author: SocialAuthor
  reactions: { type: ReactionType }[]
  _count: {
    comments: number
    reactions: number
  }
}

export interface SocialComment {
  id: string
  postId: string
  authorId: string
  parentId: string | null
  content: string
  createdAt: string
  updatedAt: string
  editedAt: string | null
  author: SocialAuthor
}

export interface CursorPage<T> {
  items: T[]
  hasMore: boolean
  nextCursor: string | null
}

export interface CreatePostInput {
  content: string
  visibility: Visibility
}

export type UpdatePostInput = Partial<CreatePostInput>

export interface CreateCommentInput {
  content: string
  parentId?: string
}
