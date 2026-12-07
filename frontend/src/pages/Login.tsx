import { useState, type FormEvent } from "react"
import { Link, useLocation, useNavigate } from "react-router-dom"
import { PasswordInput } from "@/components/PasswordInput"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { Label } from "../components/ui/label"
import { login } from "../features/auth/api"
import { ApiError } from "../lib/api"

export default function Login() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<ApiError | string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? "/discover"

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(email.trim(), password)
      navigate(from, { replace: true })
    } catch (err) {
      setError(err instanceof ApiError ? err : "Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  const message = typeof error === "string" ? error : error?.message
  const needsVerify = error instanceof ApiError && error.status === 403

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-[380px] flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Log in</h1>
        <p className="mt-1 text-muted-foreground">Welcome back.</p>
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="email">Email</Label>
        <Input
          id="email"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 rounded-xl"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <Label htmlFor="password">Password</Label>
          <Link to="/forgot-password" className="text-xs font-semibold text-muted-foreground hover:text-foreground">
            Forgot password?
          </Link>
        </div>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="current-password" />
      </div>

      {message && (
        <p role="alert" className="text-sm text-destructive">
          {message}{" "}
          {needsVerify && (
            <Link to="/verify-email" state={{ email }} className="font-semibold underline">
              Resend verification email
            </Link>
          )}
        </p>
      )}

      <Button type="submit" disabled={loading} className="h-11 w-full rounded-xl font-semibold">
        {loading ? "Logging in…" : "Log in"}
      </Button>

      <p className="text-center text-[13px] text-muted-foreground">
        New here?{" "}
        <Link to="/signup" className="font-semibold text-foreground">
          Create an account
        </Link>
      </p>
    </form>
  )
}