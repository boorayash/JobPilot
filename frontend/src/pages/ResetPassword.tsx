import { useState, type FormEvent } from "react"
import { Link, useSearchParams } from "react-router-dom"
import { PasswordInput } from "@/components/PasswordInput"
import { PasswordRules } from "@/components/PasswordRules"
import { Button } from "@/components/ui/button"
import { Label } from "@/components/ui/label"
import { resetPassword } from "@/features/auth/api"
import { ApiError } from "@/lib/api"
import { passwordOk } from "@/lib/passwordRules"

export default function ResetPassword() {
  const token = useSearchParams()[0].get("token")
  const [password, setPassword] = useState("")
  const [done, setDone] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (!token || !passwordOk(password)) return
    setError(null)
    setLoading(true)
    try {
      setDone((await resetPassword(token, password)).message)
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (!token || done) {
    return (
      <div className="flex w-full max-w-[380px] flex-col gap-4 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">{done ? "Password updated" : "Link not valid"}</h1>
        <p className="text-muted-foreground">{done ?? "This reset link is missing or incomplete. Request a new one."}</p>
        <Button asChild className="h-11 rounded-xl font-semibold">
          <Link to={done ? "/login" : "/forgot-password"}>{done ? "Go to log in" : "Request a new link"}</Link>
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit} className="flex w-full max-w-[380px] flex-col gap-5">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Choose a new password</h1>
        <p className="mt-1 text-muted-foreground">Use something you have not used before.</p>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="password">New password</Label>
        <PasswordInput id="password" value={password} onChange={setPassword} autoComplete="new-password" />
        <PasswordRules password={password} />
      </div>
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}{" "}
          <Link to="/forgot-password" className="font-semibold underline">
            Request a new link
          </Link>
        </p>
      )}
      <Button type="submit" disabled={loading || !passwordOk(password)} className="h-11 w-full rounded-xl font-semibold">
        {loading ? "Saving…" : "Update password"}
      </Button>
    </form>
  )
}