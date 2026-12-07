import { create } from "zustand"

export type User = {
  id: string
  email: string
  is_verified: boolean
  preferred_roles: string[]
}

type AuthState = {
  accessToken: string | null
  user: User | null
  status: "loading" | "authed" | "anon"
  setAccessToken: (token: string | null) => void
  setSession: (user: User) => void
  clear: () => void
}

export const useAuth = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  status: "loading",
  setAccessToken: (accessToken) => set({ accessToken }),
  setSession: (user) => set({ user, status: "authed" }),
  clear: () => set({ accessToken: null, user: null, status: "anon" }),
}))