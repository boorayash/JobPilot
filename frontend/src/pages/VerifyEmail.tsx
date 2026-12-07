import { useEffect, useState, type FormEvent } from "react"
import { Link, useLocation, useSearchParams } from "react-router-dom"
import { Mail } from "lucide-react"
import { Button } from "../components/ui/button"
import { Input } from "../components/ui/input"
import { resendVerification, verifyEmail } from "@/features/auth/api"
import { ApiError } from "../lib/api"

function errorText(err: unknown) {
  return err instanceof ApiError ? err.message : "Something went wrong. Please try again."
}

function TokenCheck({ token }: { token: string }) {
  const [state, setState] = useState({ status: "loading", message: "" })

  useEffect(() => {
    let cancelled = false
    verifyEmail(token)
      .then((r) => !cancelled && setState({ status: "ok", message: r.message }))
      .catch((e) => !cancelled && setState({ status: "error", message: errorText(e) }))
    return () => {
      cancelled = true
    }
  }, [token])

  return (
    <div className="flex w-full max-w-[420px] flex-col items-center gap-4 text-center">
      <h1 className="text-2xl font-semibold tracking-tight">
        {state.status === "loading" ? "Verifying…" : state.status === "ok" ? "Email verified" : "Link not valid"}
      </h1>
      {state.message && (
        <p className={state.status === "error" ? "text-destructive" : "text-muted-foreground"}>{state.message}</p>
      )}
      {state.status !== "loading" && (
        <Button asChild className="h-11 w-full rounded-xl font-semibold">
          <Link to="/login">Go to log in</Link>
        </Button>
      )}
    </div>
  )
}

function CheckInbox() {
  const stateEmail = (useLocation().state as { email?: string } | null)?.email ?? ""
  const [email, setEmail] = useState(stateEmail)
  const [note, setNote] = useState<{ text: string; error: boolean } | null>(null)
  const [loading, setLoading] = useState(false)

  async function resend(e: FormEvent) {
    e.preventDefault()
    setLoading(true)
    setNote(null)
    try {
      const r = await resendVerification(email.trim())
      setNote({ text: r.message, error: false })
    } catch (err) {
      setNote({ text: errorText(err), error: true })
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={resend} className="flex w-full max-w-[420px] flex-col items-center gap-[18px] text-center">
      <div className="flex size-14 items-center justify-center rounded-full border border-border bg-secondary">
        <Mail className="size-6" />
      </div>
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Check your email</h1>
        <p className="mt-2 text-muted-foreground">
          {stateEmail ? (
            <>
              We sent a verification link to <strong className="text-foreground">{stateEmail}</strong>. It expires in
              24 hours.
            </>
          ) : (
            "Enter your email and we will send a new verification link."
          )}
        </p>
      </div>
      {!stateEmail && (
        <Input
          type="email"
          required
          placeholder="you@example.com"
          aria-label="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="h-11 rounded-xl"
        />
      )}
      <Button type="submit" variant="outline" disabled={loading || !email} className="h-11 w-full rounded-xl font-semibold">
        {loading ? "Sending…" : "Resend email"}
      </Button>
      {note && (
        <p role="status" className={note.error ? "text-sm text-destructive" : "text-sm text-muted-foreground"}>
          {note.text}
        </p>
      )}
      <p className="text-xs text-muted-foreground">
        Not there? Check spam. You can request up to 5 emails every 15 minutes.
      </p>
      <Link to="/signup" className="text-[13px] font-semibold">
        Use a different email
      </Link>
    </form>
  )
}

export default function VerifyEmail() {
  const token = useSearchParams()[0].get("token")
  return token ? <TokenCheck token={token} /> : <CheckInbox />
}