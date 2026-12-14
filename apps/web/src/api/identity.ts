import { api } from './client'

export interface IdentityStatus {
  linked: boolean
  linkedAt: string | null
}

export async function getIdentityStatus(): Promise<IdentityStatus> {
  const { data } = await api.get<IdentityStatus>(
    '/auth/oidc/status',
  )

  return data
}

export function loginWithIdentity(): void {
  window.location.assign('/api/v1/auth/oidc/login')
}

export async function beginIdentityLink(
  password: string,
): Promise<void> {
  const { data } = await api.post<{
    authorizationUrl: string
  }>('/auth/oidc/link', { password })

  const url = new URL(data.authorizationUrl)

  if (
    url.origin !== 'https://id.mikrusmusic.pl' ||
    url.pathname !== '/realms/mikos/protocol/openid-connect/auth'
  ) {
    throw new Error('Invalid identity authorization URL')
  }

  window.location.assign(url.toString())
}

export async function confirmIdentityLink(
  password: string,
): Promise<void> {
  await api.post('/auth/oidc/link/confirm', {
    password,
  })
}

export async function cancelIdentityLink(): Promise<void> {
  await api.post('/auth/oidc/link/cancel')
}
