import { Link, Outlet, useLocation } from "react-router-dom"
import { CompanyAvatar } from "../components/CompanyAvatar"
import { Logo } from "../components/Logo"

const PROMPTS: Record<string, [string, string, string]> = {
  "/login": ["New to JobPilot?", "Sign up", "/signup"],
  "/signup": ["Already have an account?", "Log in", "/login"],
  "/forgot-password": ["Remembered it?", "Log in", "/login"],
  "/reset-password": ["Remembered it?", "Log in", "/login"],
}

function SampleCard(props: { company: string; title: string; pct: number; skills: string; bar: number }) {
  return (
    <div className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <CompanyAvatar name={props.company} />
        <div>
          <div className="text-[11px] uppercase tracking-wider text-muted-foreground">{props.company}</div>
          <div className="text-sm font-semibold">{props.title}</div>
        </div>
      </div>
      <div className="h-px bg-border" />
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-muted-foreground">Match score</span>
        <span className="font-semibold">{props.pct}%</span>
      </div>
      <div className="flex items-center justify-between text-[13px]">
        <span className="text-muted-foreground">Skills matched</span>
        <span className="flex items-center gap-2.5">
          <span className="h-1.5 w-20 rounded-full bg-secondary">
            <span className="block h-1.5 rounded-full bg-success" style={{ width: `${props.bar}%` }} />
          </span>
          <span className="font-semibold">{props.skills}</span>
        </span>
      </div>
    </div>
  )
}

function Preview() {
  return (
    <section className="hidden flex-col gap-7 border-r border-border bg-background/40 p-12 lg:flex lg:flex-[1.05]">
      <div>
        <h2 className="max-w-md text-3xl font-semibold leading-tight tracking-tight">
          See which jobs your resume actually fits.
        </h2>
        <p className="mt-3 max-w-md text-[15px] text-muted-foreground">
          Upload a resume, pick your roles, and every job is ranked by how many of its required skills you have.
          The score comes from code, so you can see exactly why.
        </p>
      </div>
      <div className="flex max-w-md flex-col gap-3">
        <SampleCard company="Cedar Analytics" title="Senior Data Engineer" pct={86} skills="7 of 9" bar={78} />
        <SampleCard company="Northwind Labs" title="Backend Engineer (Python)" pct={77} skills="6 of 8" bar={75} />
      </div>
      <p className="mt-auto text-xs text-muted-foreground">
        Sample data. Real jobs come from Remotive, RemoteOK and Arbeitnow.
      </p>
    </section>
  )
}

export default function AuthLayout() {
  const { pathname } = useLocation()
  const [prompt, label, to] = PROMPTS[pathname] ?? ["Already verified?", "Log in", "/login"]
  const showPreview = pathname === "/login" || pathname === "/signup"

  return (
    <div className="flex min-h-screen flex-col gap-3 p-4">
      <header className="flex items-center justify-between">
        <Logo />
        <div className="flex items-center gap-2.5 rounded-full border border-border bg-panel py-1.5 pl-[18px] pr-1.5 text-[13px] text-muted-foreground">
          <span className="hidden sm:inline">{prompt}</span>
          <Link to={to} className="rounded-full bg-accent px-3.5 py-1.5 font-semibold text-foreground">
            {label}
          </Link>
        </div>
      </header>
      <div className="flex flex-1 overflow-hidden rounded-3xl border border-border bg-panel">
        {showPreview && <Preview />}
        <section className="flex flex-1 items-center justify-center p-6 sm:p-8">
          <Outlet />
        </section>
      </div>
    </div>
  )
}