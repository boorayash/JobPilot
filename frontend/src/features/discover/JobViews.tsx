import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router-dom"
import { CompanyAvatar } from "@/components/CompanyAvatar"
import { sourceLabel, tierStyle } from "@/features/discover/meta"
import type { DiscoveredJob } from "@/features/discover/api"
import { safeHttpUrl } from "@/lib/url"
import { cn } from "@/lib/utils"

function OpenButton({ job }: { job: DiscoveredJob }) {
  const url = safeHttpUrl(job.source_url)
  if (!url) return null
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Open ${job.title} on ${sourceLabel(job.source)}`}
      className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-input bg-secondary text-foreground hover:bg-accent relative z-10"
    >
      <ArrowUpRight className="size-3.5" />
    </a>
  )
}

export function JobCard({ job, index = 0 }: { job: DiscoveredJob; index?: number }) {
  const t = tierStyle(job.tier)
  const to = { search: `?job=${job.job_id}&resume=${job.matched_resume.id}` }
  const pct = Math.round(job.final_score * 100)
  const filled = Math.min(5, Math.round(pct / 20))
  const { strong, missing } = job.strong_matches
  const total = strong.length + missing.length
  const chips = [
    ...strong.slice(0, 2).map((s) => ({ s, ok: true })),
    ...missing.slice(0, 1).map((s) => ({ s, ok: false })),
  ]
  const company = job.company ?? "Unknown company"

  return (
        <article
            style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
            className="flex animate-rise flex-col gap-3.5 rounded-[18px] border border-border bg-card p-4 transition-colors duration-150 hover:border-input relative"
        >
      <div className="flex items-center gap-3">
        <CompanyAvatar name={company} logoUrl={job.company_logo_url} size={42} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[11px] uppercase tracking-wider text-muted-foreground">{company}</div>
          <Link to={to} title={job.title} className="block truncate text-sm font-semibold after:absolute after:inset-0 after:content-['']">
            {job.title}
          </Link>
        </div>
        <OpenButton job={job} />
      </div>

      <div className="h-px bg-border" />

      <div className="flex items-center justify-between text-[13px]">
        <span className="text-muted-foreground">Match score</span>
        <span className="flex items-center gap-2">
          <span className="font-semibold">{pct}%</span>
          <span className="flex gap-1" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((k) => (
              <span
                key={k}
                className={cn("size-3.5 rounded-full border-[3px] bg-card", k < filled ? t.border : "border-input")}
              />
            ))}
          </span>
        </span>
      </div>

      <div className="flex items-center justify-between text-[13px]">
        <span className="text-muted-foreground">Skills matched</span>
        <span className="flex items-center gap-2.5">
          <span className="h-1.5 w-[84px] rounded-full bg-secondary">
            <span
              className={cn("block h-1.5 origin-left animate-grow rounded-full", t.bar)}
              style={{ width: `${total ? (strong.length / total) * 100 : 0}%` }}
            />
          </span>
          <span className="font-semibold">
            {strong.length} of {total}
          </span>
        </span>
      </div>

      {chips.length > 0 && (
        <>
          <div className="h-px bg-border" />
          <div className="flex flex-wrap gap-1.5">
            {chips.map(({ s, ok }) => (
              <span
                key={s}
                className={cn(
                  "rounded-lg bg-secondary px-2.5 py-1 text-xs font-medium",
                  ok ? "text-success" : "text-muted-foreground",
                )}
              >
                {ok ? "✓" : "–"} {s}
              </span>
            ))}
          </div>
        </>
      )}

      {job.suggested_resume && (
        <p className="text-xs text-muted-foreground">
          Scores {Math.round(job.suggested_resume.final_score * 100)}% with{" "}
          <span className="text-foreground">{job.suggested_resume.name}</span>
        </p>
      )}
    </article>
  )
}

export function JobRow({ job, index = 0 }: { job: DiscoveredJob; index?: number }) {
  const t = tierStyle(job.tier)
  const to = { search: `?job=${job.job_id}&resume=${job.matched_resume.id}` }
  const pct = Math.round(job.final_score * 100)
  const { strong, missing } = job.strong_matches
  const url = safeHttpUrl(job.source_url)

  return (
        <article
         style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
         className="flex animate-rise flex-wrap items-center gap-x-4 gap-y-3 rounded-2xl border border-border bg-card px-4 py-3 transition-colors duration-150 hover:border-input relative"
        >
      <div
        className="flex size-[46px] shrink-0 items-center justify-center rounded-full"
        style={{ background: `conic-gradient(${t.color} ${Math.round(pct * 3.6)}deg, var(--secondary) 0)` }}
      >
        <div className="flex size-9 items-center justify-center rounded-full bg-card text-[13px] font-bold">{pct}</div>
      </div>

      <div className="min-w-0 basis-full sm:w-[230px] sm:shrink-0 sm:basis-auto">
          <Link to={to} title={job.title} className="block truncate text-sm font-semibold after:absolute after:inset-0 after:content-['']">
            {job.title}
          </Link>
        <div className="text-xs text-muted-foreground">
          {job.company ?? "Unknown company"} ·{" "}
          {url ? (
            <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground relative z-10">
              via {sourceLabel(job.source)} ↗
            </a>
          ) : (
            sourceLabel(job.source)
          )}
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-wrap gap-1.5">
        {strong.slice(0, 8).map((s) => (
          <span key={s} className="rounded-md bg-success/10 px-2 py-0.5 text-xs text-success">
            {s}
          </span>
        ))}
        {missing.slice(0, 5).map((s) => (
          <span key={s} className="rounded-md border border-dashed border-input px-2 py-px text-xs text-muted-foreground">
            {s}
          </span>
        ))}
        {strong.length > 8 || missing.length > 5 ? (
          <span className="px-1 py-px text-xs text-muted-foreground">
            +{Math.max(0, strong.length - 8) + Math.max(0, missing.length - 5)} more
          </span>
        ) : null}
      </div>

      <OpenButton job={job} />
    </article>
  )
}