import axios from 'axios'
import type { InternalAxiosRequestConfig } from 'axios'
import { useAuthStore } from '../stores/auth.store'
import type { AuthResponse } from '../types/auth'
import { withSessionLock } from './session-lock'

export const publicApi = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
  withCredentials: true,
})

export const api = axios.create({
  baseURL: '/api/v1',
  timeout: 15000,
  withCredentials: true,
})

interface RetryConfig extends InternalAxiosRequestConfig {
  _retry?: boolean
  _sessionId?: string | null
}

let refreshPromise: Promise<string> | null = null

export function refreshSession(): Promise<string> {
  if (refreshPromise) return refreshPromise

  const expectedSession = useAuthStore.getState().sessionId

  refreshPromise = withSessionLock(async () => {
    const store = useAuthStore.getState()

    if (store.sessionId !== expectedSession) {
      throw new Error('Session changed')
    }

    try {
      const { data } = await publicApi.post<AuthResponse>(
        '/auth/web/refresh',
      )

      if (
        expectedSession &&
        data.sessionId !== expectedSession
      ) {
        store.clearSession()
        window.location.reload()
        throw new Error('Session changed')
      }

      store.setSession(data)
      return data.accessToken
    } catch (error) {
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 401 &&
        useAuthStore.getState().sessionId === expectedSession
      ) {
        useAuthStore.getState().clearSession()
      }

      throw error
    }
  }).finally(() => {
    refreshPromise = null
  })

  return refreshPromise
}

api.interceptors.request.use((config: RetryConfig) => {
  const state = useAuthStore.getState()

  if (
    config._sessionId !== undefined &&
    config._sessionId !== state.sessionId
  ) {
    throw new Error('Session changed')
  }

  config._sessionId = state.sessionId

  if (state.accessToken) {
    config.headers.Authorization = `Bearer ${state.accessToken}`
  } else {
    delete config.headers.Authorization
  }

  return config
})

api.interceptors.response.use(
  response => {
    const config = response.config as RetryConfig

    if (
      config._sessionId !== useAuthStore.getState().sessionId
    ) {
      throw new Error('Session changed')
    }

    return response
  },
  async error => {
    const config = error.config as RetryConfig | undefined
    const state = useAuthStore.getState()

    if (
      error.response?.status !== 401 ||
      !config ||
      config._retry ||
      !state.sessionId ||
      config._sessionId !== state.sessionId
    ) {
      throw error
    }

    config._retry = true

    if (
      !state.accessToken ||
      config.headers.Authorization ===
        `Bearer ${state.accessToken}`
    ) {
      await refreshSession()
    }

    if (
      config._sessionId !== useAuthStore.getState().sessionId
    ) {
      throw error
    }

    return api(config)
  },
)

export function getApiError(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const status = error.response?.status

    if (status === 401) return 'Nieprawidłowe dane logowania.'
    if (status === 409) return 'Nazwa użytkownika lub e-mail są zajęte.'
    if (status === 429) return 'Zbyt wiele prób. Spróbuj za chwilę.'
    if (!error.response) return 'Brak połączenia z serwerem.'

    const message = error.response.data?.message

    if (Array.isArray(message)) return message.join(', ')
    if (typeof message === 'string') return message
  }

  return 'Wystąpił nieoczekiwany błąd.'
}
