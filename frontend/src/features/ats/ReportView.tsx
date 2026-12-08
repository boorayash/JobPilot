import type { ReactNode } from "react"

import { ScoreRing } from "@/components/ScoreRing"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { reportDate, type AtsReport } from "./api"

function Card({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <section className="rounded-[18px] border border-border bg-card p-4">
      {title && <h3 className="mb-3 text-sm font-medium">{title}</h3>}
      {children}
    </section>
  )
}

const chip = "inline-block rounded-full px-2.5 py-0.5 text-xs"

export function ReportView({
  report,
  onRerun,
  rerunning,
  error,
}: {
  report: AtsReport
  onRerun: () => void
  rerunning: boolean
  error?: string
}) {
  const k = report.keywords
  return (
    <div className="grid gap-4">
      <Card>
        <div className="flex items-center gap-4">
          <ScoreRing score={report.score} size={64} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-base font-medium">{report.job.title}</p>
            <p className="truncate text-sm text-muted-foreground">
              {report.job.company ? `${report.job.company} · ` : ""}checked with {report.resume.name} ·{" "}
              {reportDate(report)}
            </p>
          </div>
          <Button variant="outline" onClick={onRerun} disabled={rerunning}>
            {rerunning ? "Checking…" : "Run again"}
          </Button>
        </div>
        {error && <p className="mt-2 text-xs text-destructive">{error}</p>}
      </Card>

      <Card title="Score breakdown">
        <div className="grid gap-4">
          {report.checks.map((c) => {
            const ratio = c.max_points ? c.points / c.max_points : 0
            return (
              <div key={c.key}>
                <div className="flex justify-between text-sm">
                  <span>{c.label}</span>
                  <span>
                    {Math.round(c.points)} / {c.max_points}
                  </span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border">
                  <div
                    className={cn("h-full rounded-full", ratio >= 0.8 ? "bg-success" : "bg-tier-stretch")}
                    style={{ width: `${ratio * 100}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{c.detail}</p>
              </div>
            )
          })}
        </div>
      </Card>

      <Card title="Keywords">
        <div className="flex flex-wrap gap-1.5">
          {k.found.map((s) => (
            <span key={s} className={cn(chip, "bg-success/10 text-success")}>
              {s}
            </span>
          ))}
          {k.implied.map((s) => (
            <span key={s} className={cn(chip, "bg-tier-stretch/10 text-tier-stretch")}>
              {s} · implied
            </span>
          ))}
          {k.missing_required.map((s) => (
            <span key={s} className={cn(chip, "border border-dashed text-muted-foreground")}>
              {s}
            </span>
          ))}
          {k.missing_preferred.map((s) => (
            <span key={s} className={cn(chip, "border border-dashed text-muted-foreground/60")}>
              {s}
            </span>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Green: written in your resume. Amber: implied, so spell it out. Dashed: missing (fainter means nice to have).
        </p>
      </Card>

      <Card title="What to improve">
        {report.suggestions.length ? (
          <ol className="grid gap-3 text-sm">
            {report.suggestions.map((s, i) => (
              <li key={i} className="flex gap-3">
                <span className="w-4 shrink-0 text-muted-foreground">{i + 1}</span>
                <p>
                  <span className="font-medium">{s.area}.</span>{" "}
                  <span className="text-muted-foreground">{s.advice}</span>
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="text-sm text-muted-foreground">
            {report.suggestions_failed
              ? "Suggestions aren't available right now. Your score isn't affected. Run the check again in a minute."
              : "Nothing to suggest."}
          </p>
        )}
        <p className="mt-4 text-xs text-muted-foreground">
          Suggestions only cover things that are true for you. The score is computed by code, not the AI.
        </p>
      </Card>
    </div>
  )
}