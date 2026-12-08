import { useState } from "react"
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom"
import { BarChart3, Bot, Compass, FileText, LogOut, Menu, MessagesSquare, ScanSearch, X } from "lucide-react"
import { Logo } from "../components/Logo"
import { logout } from "../features/auth/api"
import { queryClient } from "@/lib/query"
import { cn } from "@/lib/utils"
import { useAuth } from "@/stores/auth"

const TOP = [
  { to: "/discover", label: "Discover", icon: Compass },
  { to: "/resumes", label: "Resumes", icon: FileText },
]
const TOOLS = [
  { to: "/ats", label: "ATS Analyzer", icon: ScanSearch },
  { to: "/interview", label: "Interview Prep", icon: MessagesSquare },
  { to: "/insights", label: "Insights", icon: BarChart3 },
  { to: "/agent", label: "Career Agent", icon: Bot },
]

export default function AppShell() {
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const user = useAuth((s) => s.user)

  async function onLogout() {
    await logout()
    queryClient.clear()
    navigate("/login", { replace: true })
  }

  const link = (item: (typeof TOP)[number]) => (
    <NavLink
      key={item.to}
      to={item.to}
      onClick={() => setOpen(false)}
      className={({ isActive }) =>
        cn(
          "flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
          isActive ? "bg-accent text-foreground" : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
        )
      }
    >
      <item.icon className="size-[18px]" />
      {item.label}
    </NavLink>
  )

  return (
    <div className="flex min-h-screen flex-col gap-3 p-3 md:h-screen md:flex-row md:gap-4 md:p-4">
      <aside className="flex shrink-0 flex-col gap-3 md:w-[220px]">
        <div className="flex items-center justify-between gap-2">
          <Logo />
          <button
            type="button"
            aria-label="Menu"
            onClick={() => setOpen((o) => !o)}
            className="flex size-10 items-center justify-center rounded-full border border-border bg-panel md:hidden"
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>

        <nav
          className={cn(
            "flex-col gap-0.5 rounded-[20px] border border-border bg-panel p-2.5",
            open ? "flex" : "hidden md:flex",
          )}
        >
          {TOP.map(link)}
          <div className="mx-1 my-2 h-px bg-border" />
          {TOOLS.map(link)}
        </nav>

        <div className="hidden flex-1 md:block" />

        <div
          className={cn(
            "items-center gap-2 rounded-full border border-border bg-panel py-2 pl-2 pr-2.5",
            open ? "flex" : "hidden md:flex",
          )}
        >
          <div className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-secondary font-semibold uppercase">
            {user?.email[0] ?? "?"}
          </div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[13px] font-semibold">{user?.email.split("@")[0]}</div>
            <div className="truncate text-[11px] text-muted-foreground">{user?.email}</div>
          </div>
          <button
            type="button"
            aria-label="Log out"
            onClick={onLogout}
            className="flex size-[30px] shrink-0 items-center justify-center rounded-full border border-input text-muted-foreground hover:text-foreground"
          >
            <LogOut className="size-[15px]" />
          </button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-auto rounded-3xl border border-border bg-panel p-4 sm:p-6 md:px-7">
        <div key={pathname} className="animate-rise">
          <Outlet />
        </div>
      </main>
    </div>
  )
}