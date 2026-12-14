import { api, publicApi, refreshSession } from './client'
import {
  withSessionLock,
  announceSessionChange,
} from './session-lock'

import { useAuthStore } from '../stores/auth.store'

import type {
  AuthResponse,
  LoginData,
  RegisterData,
  User,
} from '../types/auth'

export function login(credentials: LoginData) {
  return withSessionLock(async () => {
    const { data } = await publicApi.post<AuthResponse>(
      '/auth/web/login',
      credentials,
    )

    useAuthStore.getState().setSession(data)
    announceSessionChange()

    return data
  })
}

export function register(credentials: RegisterData) {
  return withSessionLock(async () => {
    const { data } = await publicApi.post<AuthResponse>(
      '/auth/web/register',
      credentials,
    )

    useAuthStore.getState().setSession(data)
    announceSessionChange()

    return data
  })
}

export async function restoreSession() {
  await refreshSession()
}

export async function getMe(): Promise<User> {
  const sessionId = useAuthStore.getState().sessionId
  const { data } = await api.get<User>('/auth/me')

  if (useAuthStore.getState().sessionId !== sessionId) {
    throw new Error('Session changed')
  }

  useAuthStore.getState().setUser(data)

  return data
}

export function logout() {
  return withSessionLock(async () => {
    await publicApi.post('/auth/web/logout')

    useAuthStore.getState().clearSession()
    announceSessionChange()
  })
}

let identityExchangePromise: Promise<AuthResponse> | null = null

export function exchangeIdentity(): Promise<AuthResponse> {
  if (identityExchangePromise) {
    return identityExchangePromise
  }

  identityExchangePromise = withSessionLock(async () => {
    const { data } = await publicApi.post<AuthResponse>(
      '/auth/web/oidc/exchange',
    )

    useAuthStore.getState().setSession(data)
    announceSessionChange()

    return data
  }).finally(() => {
    identityExchangePromise = null
  })

  return identityExchangePromise
}
