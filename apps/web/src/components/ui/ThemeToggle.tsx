import { Moon, Sun } from 'lucide-react'
import { useThemeStore } from '../../stores/theme.store'

export function ThemeToggle() {
  const { theme, toggle } = useThemeStore()

  return (
    <button
      type="button"
      className="ms-icon-button"
      onClick={toggle}
      aria-label="Zmień motyw"
      title="Zmień motyw"
    >
      {theme === 'dark'
        ? <Sun size={20} />
        : <Moon size={20} />}
    </button>
  )
}
