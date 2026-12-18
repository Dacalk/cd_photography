'use client'

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

type Theme = 'dark' | 'light'

interface ThemeContextValue {
  theme: Theme
  toggleTheme: () => void
  setTheme: (theme: Theme) => void
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined)

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>('dark')

  useEffect(() => {
    const saved = window.localStorage.getItem('cd_theme')
    const initial: Theme = saved === 'light' ? 'light' : 'dark'
    const id = window.setTimeout(() => setThemeState(initial), 0)
    document.documentElement.classList.toggle('dark', initial === 'dark')
    return () => window.clearTimeout(id)
  }, [])

  function setTheme(next: Theme) {
    setThemeState(next)
    window.localStorage.setItem('cd_theme', next)
    document.documentElement.classList.toggle('dark', next === 'dark')
  }

  function toggleTheme() {
    setTheme(theme === 'dark' ? 'light' : 'dark')
  }

  return (
    <ThemeContext.Provider value={{ theme, toggleTheme, setTheme }}>
      {children}
    </ThemeContext.Provider>
  )
}

export function useTheme() {
  const ctx = useContext(ThemeContext)
  if (!ctx) {
    throw new Error('useTheme must be used within a ThemeProvider')
  }
  return ctx
}
