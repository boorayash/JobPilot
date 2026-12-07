import { useAuth } from "../stores/auth"

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const CSRF_HEADER = { "X-Requested-With": "JobPilot" }

function errorMessage(status: number, body: unknown): string {
  if (status === 429) return "Too many attempts. Please wait a few minutes and try again."
  const detail = (body as { detail?: unknown } | null)?.detail
  if (typeof detail === "string") return detail
  if (Array.isArray(detail) && detail[0]?.msg) return String(detail[0].msg)
  return "Something went wrong. Please try again."
}

// One refresh at a time: parallel requests that hit 401 share the same call.
let inflight: Promise<string | null> | null = null

export function refreshAccessToken(): Promise<string | null> {
  if (!inflight) {
    inflight = fetch("/api/auth/refresh", { method: "POST", headers: CSRF_HEADER })
      .then(async (res) => (res.ok ? ((await res.json()).access_token as string) : null))
      .catch(() => null)
      .finally(() => {
        inflight = null
      })
  }
  return inflight
}

type Options = { method?: string; json?: unknown; form?: FormData }

export async function api<T = unknown>(
  path: string,
  { method = "GET", json, form }: Options = {},
  retried = false,
): Promise<T> {
  const token = useAuth.getState().accessToken
  const headers: Record<string, string> = {}
  if (json !== undefined) headers["Content-Type"] = "application/json"
  if (token) headers.Authorization = `Bearer ${token}`

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: form ?? (json !== undefined ? JSON.stringify(json) : undefined),
  })

  if (res.status === 401 && token && !retried) {
    const fresh = await refreshAccessToken()
    if (fresh) {
      useAuth.getState().setAccessToken(fresh)
      return api<T>(path, { method, json, form }, true)
    }
    useAuth.getState().clear()
  }

  const body = await res.json().catch(() => null)
  if (!res.ok) throw new ApiError(res.status, errorMessage(res.status, body))
  return body as T
}