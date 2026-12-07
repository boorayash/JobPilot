import { useState } from "react"
import { Input } from "../components/ui/input"

type Props = { id: string; value: string; onChange: (v: string) => void; autoComplete: string }

export function PasswordInput({ id, value, onChange, autoComplete }: Props) {
  const [show, setShow] = useState(false)
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? "text" : "password"}
        value={value}
        autoComplete={autoComplete}
        required
        onChange={(e) => onChange(e.target.value)}
        className="h-11 rounded-xl pr-16"
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute inset-y-0 right-3 text-xs font-semibold text-muted-foreground hover:text-foreground"
      >
        {show ? "Hide" : "Show"}
      </button>
    </div>
  )
}