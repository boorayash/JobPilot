import { Link } from "react-router-dom"

export function Logo() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2.5 rounded-full border border-border bg-panel px-[18px] py-2.5"
    >
      <span className="size-[26px] rounded-full border-4 border-foreground" />
      <span className="text-[17px] font-bold tracking-tight">JobPilot</span>
    </Link>
  )
}