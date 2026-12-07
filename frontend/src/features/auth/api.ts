import { api, refreshAccessToken } from "@/lib/api"
import { useAuth, type User } from "@/stores/auth"

type TokenResponse = { access_token: string }
type Message = { message: string }

async function loadUser() {
  useAuth.getState().setSession(await api<User>("/auth/me"))
}

export async function bootstrapAuth() {
  const token = await refreshAccessToken()
  if (!token) return useAuth.getState().clear()
  useAuth.getState().setAccessToken(token)
  try {
    await loadUser()
  } catch {
    useAuth.getState().clear()
  }
}

export async function login(email: string, password: string) {
  const { access_token } = await api<TokenResponse>("/auth/login", {
    method: "POST",
    json: { email, password },
  })
  useAuth.getState().setAccessToken(access_token)
  await loadUser()
}

export async function logout() {
  try {
    await api("/auth/logout", { method: "POST" })
  } finally {
    useAuth.getState().clear()
  }
}

export const signup = (email: string, password: string) =>
  api<Message>("/auth/signup", { method: "POST", json: { email, password } })

export const verifyEmail = (token: string) =>
  api<Message>("/auth/verify-email", { method: "POST", json: { token } })

export const resendVerification = (email: string) =>
  api<Message>("/auth/resend-verification", { method: "POST", json: { email } })

export const forgotPassword = (email: string) =>
  api<Message>("/auth/forgot-password", { method: "POST", json: { email } })

export const resetPassword = (token: string, newPassword: string) =>
  api<Message>("/auth/reset-password", { method: "POST", json: { token, new_password: newPassword } })