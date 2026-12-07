import { useState, type FormEvent } from "react"
import { Link, useNavigate } from "react-router-dom"
import { PasswordInput } from "@/components/PasswordInput"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { Label } from "../components/ui/label"
import { signup } from "../features/auth/api"
import { ApiError } from "../lib/api"
import { cn } from "@/lib/utils"

const RULES: [string, (p: string) => boolean][] = [
  ["8+ characters", (p) => p.length >= 8],
  ["Uppercase", (p) => /[A-Z]/.test(p)],
  ["Lowercase", (p) => /[a-z]/.test(p)],
  ["A number", (p) => /\d/.test(p)],
  ["A special character", (p) => /[^A-Za-z0-9]/.test(p)],
]

export default function Signup() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()
  const allPass = RULES.every(([, test]) => test(password))

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!allPass) return
    setError(null)
    setLoading(true)
    try {
      const cleanEmail = email.trim()
      await signup(cleanEmail, password)
      navigate("/verify-email", { state: { email: cleanEmail } })
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-[380px] flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Create your account</h1>
        <p className="mt-1 text-muted-foreground">Free while this is a student project.</p>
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
        <Label htmlFor="password">Password</Label>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1">
          {RULES.map(([label, test]) => (
            <li key={label} className={cn("text-xs", test(password) ? "text-success" : "text-muted-foreground")}>
              <span aria-hidden="true">{test(password) ? "✓" : "–"}</span> {label}
            </li>
          ))}
        </ul>
      </div>

      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}

      <Button type="submit" disabled={loading || !allPass} className="h-11 w-full rounded-xl font-semibold">
        {loading ? "Creating account…" : "Create account"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        We will email you a link to confirm your address before you can log in.
      </p>
      <p className="text-center text-[13px] text-muted-foreground">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-foreground">
          Log in
        </Link>
      </p>
    </form>
  )
}