export type Visibility = 'PUBLIC' | 'FRIENDS' | 'PRIVATE'

export interface Profile {
  displayName: string
  bio: string | null
  avatarUrl: string | null
  coverUrl: string | null
  location: string | null
  website: string | null
  visibility: Visibility
  friendsVisibility: Visibility
}

export interface User {
  id: string
  username: string
  email: string
  role: 'USER' | 'MODERATOR' | 'ADMIN'
  status: 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED'
  emailVerifiedAt: string | null
  createdAt: string
  profile: Profile | null
}

export interface AuthResponse {
  user: User
  accessToken: string
  sessionId: string
  tokenType: string
  expiresIn: number
}

export interface LoginData {
  identifier: string
  password: string
  remember: boolean
}

export interface RegisterData {
  username: string
  email: string
  displayName: string
  password: string
  remember: boolean
}
