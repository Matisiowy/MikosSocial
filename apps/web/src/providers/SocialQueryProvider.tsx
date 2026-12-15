import { useState } from 'react'
import type { ReactNode } from 'react'

import {
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query'

import axios from 'axios'

export function SocialQueryProvider({
  children,
}: {
  children: ReactNode
}) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 15000,
        gcTime: 60000,
        refetchOnWindowFocus: true,
        retry: (count, error) => {
          if (axios.isAxiosError(error)) {
            const status = error.response?.status

            if (status && status >= 400 && status < 500) {
              return false
            }
          }

          return count < 1
        },
      },
      mutations: {
        retry: false,
      },
    },
  }))

  return (
    <QueryClientProvider client={client}>
      {children}
    </QueryClientProvider>
  )
}
