import { PASSWORD_RULES } from "@/lib/passwordRules"
import { cn } from "@/lib/utils"

export function PasswordRules({ password }: { password: string }) {
  return (
    <ul className="mt-1 flex flex-wrap gap-x-3.5 gap-y-1">
      {PASSWORD_RULES.map(([label, test]) => (
        <li key={label} className={cn("text-xs", test(password) ? "text-success" : "text-muted-foreground")}>
          <span aria-hidden="true">{test(password) ? "✓" : "–"}</span> {label}
        </li>
      ))}
    </ul>
  )
}