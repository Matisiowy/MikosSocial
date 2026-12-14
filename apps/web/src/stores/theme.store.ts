import { create } from 'zustand'

type Theme = 'light' | 'dark'

function initialTheme(): Theme {
  try {
    const saved = localStorage.getItem('mikossocial-theme')

    if (saved === 'light' || saved === 'dark') {
      return saved
    }
  } catch {
    // Storage unavailable.
  }

  return window.matchMedia('(prefers-color-scheme: dark)').matches
    ? 'dark'
    : 'light'
}

function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme
}

const theme = initialTheme()
applyTheme(theme)

interface ThemeState {
  theme: Theme
  toggle: () => void
}

export const useThemeStore = create<ThemeState>((set, get) => ({
  theme,

  toggle: () => {
    const next = get().theme === 'dark' ? 'light' : 'dark'

    applyTheme(next)

    try {
      localStorage.setItem('mikossocial-theme', next)
    } catch {
      // Storage unavailable.
    }

    set({ theme: next })
  },
}))
