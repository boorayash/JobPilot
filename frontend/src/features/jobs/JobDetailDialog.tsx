import { useState } from "react"
import { ArrowUpRight } from "lucide-react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { sourceLabel, tierStyle } from "@/features/discover/meta"
import { useJobDetail, type JobDetailData } from "@/features/jobs/api"
import { ApiError } from "@/lib/api"
import { safeHttpUrl } from "@/lib/url"
import { cn } from "@/lib/utils"
import { AtsCard } from "../ats/AtsCard"

const pct = (n: number) => Math.round(n * 100)

function Bar({ label, weight, value, color }: { label: string; weight: number; value: number | null; color: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-baseline justify-between text-[13px]">
        <span>
          {label}{" "}
          <span className="text-muted-foreground">
            · {value === null ? "not counted" : `counts for ${pct(weight)}%`}
          </span>
        </span>
        <span className={cn("font-semibold", value === null && "font-normal text-muted-foreground")}>
          {value === null ? "Not stated" : `${pct(value)}%`}
        </span>
      </div>
      <div className="h-2 rounded-full bg-secondary">
        {value !== null && (
          <div className="h-2 origin-left animate-grow rounded-full" style={{ width: `${pct(value)}%`, background: color }} />
        )}
      </div>
    </div>
  )
}

function Skill({ name, have }: { name: string; have: boolean }) {
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-xl border px-3 py-2 text-sm",
        have ? "border-success/30" : "border-dashed border-input text-muted-foreground",
      )}
    >
      <span aria-hidden="true" className={have ? "text-success" : ""}>
        {have ? "✓" : "–"}
      </span>
      <span className="min-w-0 flex-1 truncate">{name}</span>
      <span className="text-xs text-muted-foreground">{have ? "You have it" : "Missing"}</span>
    </div>
  )
}

function Body({ data }: { data: JobDetailData }) {
  const { job, match } = data
  const t = tierStyle(match.tier)
  const score = pct(match.final_score)
  const url = safeHttpUrl(job.source_url)
  const haveCount = match.required_skills.filter((s) => s.have).length
  const w = match.breakdown.weights
  const sr = match.suggested_resume

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center gap-4 pr-8">
        <div
          className="flex size-[68px] shrink-0 items-center justify-center rounded-full"
          style={{ background: `conic-gradient(${t.color} ${Math.round(score * 3.6)}deg, var(--secondary) 0)` }}
        >
          <div className="flex size-[52px] items-center justify-center rounded-full bg-background text-xl font-bold">{score}</div>
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2.5">
            <DialogTitle className="text-xl font-semibold tracking-tight">{job.title}</DialogTitle>
            <span className="rounded-full border px-2.5 py-0.5 text-xs font-semibold" style={{ color: t.color, borderColor: t.color }}>
              {t.label}
            </span>
          </div>
          <DialogDescription asChild>
            <div className="mt-1 text-sm text-muted-foreground">
              {job.company ?? "Unknown company"} ·{" "}
              {job.is_private ? (
                "Pasted by you"
              ) : url ? (
                <a href={url} target="_blank" rel="noopener noreferrer" className="hover:text-foreground">
                  via {sourceLabel(job.source)} ↗
                </a>
              ) : (
                sourceLabel(job.source)
              )}
            </div>
          </DialogDescription>
        </div>
        {url && (
          <Button asChild className="h-10 rounded-xl font-semibold">
            <a href={url} target="_blank" rel="noopener noreferrer">
              Apply on {sourceLabel(job.source)} <ArrowUpRight className="size-4" />
            </a>
          </Button>
        )}
      </div>

      <div className="grid gap-5 md:grid-cols-[1fr_280px]">
        <div className="flex flex-col gap-5">
          <section className="flex flex-col gap-4 rounded-[18px] border border-border bg-card p-5">
            <div>
              <h2 className="text-[15px] font-semibold">Why this score</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {match.breakdown.experience_fit === null
                    ? `This posting doesn't state experience, so only skills overlap and semantic similarity count, weighted ${pct(w.skills)}:${pct(w.similarity)}. `
                    : `Final score = ${pct(w.skills)}% skills overlap + ${pct(w.experience)}% experience fit + ${pct(w.similarity)}% semantic similarity. `}
                Matched with <strong className="text-foreground">{match.resume.name}</strong>.
              </p>
            </div>
            <Bar label="Skills overlap" weight={w.skills} value={match.breakdown.skills_overlap} color={t.color} />
            <Bar label="Experience fit" weight={w.experience} value={match.breakdown.experience_fit} color={t.color} />
            <Bar label="Semantic similarity" weight={w.similarity} value={match.breakdown.similarity} color={t.color} />
            {(job.experience_years_required ?? 0) > 0 && (
                <p className="text-xs text-muted-foreground">
                    Expects about {job.experience_years_required} years; your resume shows {match.candidate_years}.
                </p>
            )}
          </section>

          <section className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5">
            <h2 className="text-[15px] font-semibold">
              Required skills{" "}
              <span className="text-xs font-normal text-muted-foreground">
                · {haveCount} of {match.required_skills.length} on your resume
              </span>
            </h2>
            <div className="grid gap-2 sm:grid-cols-2">
              {match.required_skills.map((s) => (
                <Skill key={s.name} {...s} />
              ))}
            </div>
            {match.preferred_skills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                Nice to have:
                {match.preferred_skills.map((s) => (
                  <span key={s.name} className={cn("rounded-md bg-secondary px-2 py-0.5", s.have && "text-success")}>
                    {s.have ? "✓ " : ""}
                    {s.name}
                  </span>
                ))}
              </div>
            )}
          </section>

          {job.responsibilities.length > 0 && (
            <section className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-5">
              <div className="flex items-baseline justify-between">
                <h2 className="text-[15px] font-semibold">What the role involves</h2>
                <span className="text-xs text-muted-foreground">From the posting</span>
              </div>
              <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground marker:text-border">
                {job.responsibilities.slice(0, 8).map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="flex flex-col gap-4">
          <AtsCard jobId={data.job.id} resumeId={data.match.resume.id} />

          <section className="flex flex-col gap-2 rounded-[18px] border border-border bg-card p-4">
            <h2 className="text-[15px] font-semibold">Interview prep</h2>
            <p className="text-xs text-muted-foreground">Practice questions generated from this posting. Coming soon.</p>
          </section>

          {sr && (
            <section className="rounded-[18px] border border-border bg-card p-4 text-[13px] text-muted-foreground">
              Your <strong className="text-foreground">{sr.name}</strong> scores {pct(sr.final_score)}% on this job (
              {pct(sr.final_score) - score >= 0 ? "+" : ""}
              {pct(sr.final_score) - score}).{" "}
              <Link
                to={{ search: `?job=${job.id}&resume=${sr.id}` }}
                replace
                className="font-semibold text-foreground hover:underline"
              >
                Switch resume
              </Link>
            </section>
          )}
        </aside>
      </div>
    </div>
  )
}

type Props = { jobId: string | null; resumeId: string | null; onClose: () => void }

export function JobDetailDialog({ jobId, resumeId, onClose }: Props) {
  // Keep showing the last job while the dialog animates closed.
  const [last, setLast] = useState({ jobId, resumeId })
  if (jobId && (jobId !== last.jobId || resumeId !== last.resumeId)) setLast({ jobId, resumeId })

  const { data, error } = useJobDetail(last.jobId, last.resumeId)

  return (
    <Dialog open={jobId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-4xl">
        {data ? (
          <Body data={data} />
        ) : (
          <>
            <DialogTitle className="sr-only">Job details</DialogTitle>
            <DialogDescription className="sr-only">Loading job details</DialogDescription>
            {error ? (
              <p role="alert" className="text-sm text-destructive">
                {error instanceof ApiError ? error.message : "Could not load this job."}
              </p>
            ) : (
              <div className="h-64 animate-pulse rounded-[18px] bg-secondary" />
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}