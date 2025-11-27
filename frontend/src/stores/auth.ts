import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

interface AuthState {
  token: string | null
  sessionId: string | null
  user: {
    username: string
    hostname: string
  } | null
  isAuthenticated: boolean
  setAuth: (token: string, sessionId: string, user: { username: string; hostname: string }) => void
  clearAuth: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      sessionId: null,
      user: null,
      isAuthenticated: false,
      setAuth: (token, sessionId, user) =>
        set({
          token,
          sessionId,
          user,
          isAuthenticated: true
        }),
      clearAuth: () =>
        set({
          token: null,
          sessionId: null,
          user: null,
          isAuthenticated: false
        }),
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
    }
  )
)