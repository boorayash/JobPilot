import { Link } from "react-router-dom"

import { ScoreRing } from "@/components/ScoreRing"
import { Button } from "@/components/ui/button"
import { reportDate, useAtsReports, useRunAts } from "./api"

const SHORT: Record<string, string> = {
  keywords: "Keywords",
  sections: "Sections",
  impact: "Impact",
  format: "Format",
}

export function AtsCard({ jobId, resumeId }: { jobId: string; resumeId: string | null }) {
  const reports = useAtsReports({ jobId, resumeId })
  const run = useRunAts()
  const report = reports.data?.[0]

  return (
    <section className="rounded-[18px] border border-border bg-card p-4">
      <h3 className="text-sm font-medium">ATS check for this job</h3>

      {run.isPending ? (
        <div className="mt-2">
          <p className="text-sm text-muted-foreground">Checking keywords, sections and impact…</p>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-border">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-foreground" />
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Usually takes a few seconds.</p>
        </div>
      ) : report ? (
        <div className="mt-3">
          <div className="flex items-center gap-3">
            <ScoreRing score={report.score} />
            <div>
              <p className="text-sm font-medium">{Math.round(report.score)} out of 100</p>
              <p className="text-xs text-muted-foreground">Checked {reportDate(report)}</p>
            </div>
          </div>
          <dl className="mt-3 grid gap-1 text-xs">
            {report.checks.map((c) => (
              <div key={c.key} className="flex justify-between">
                <dt className="text-muted-foreground">{SHORT[c.key] ?? c.label}</dt>
                <dd>
                  {Math.round(c.points)} / {c.max_points}
                </dd>
              </div>
            ))}
          </dl>
          <Button asChild variant="outline" className="mt-3 w-full">
            <Link to={`/ats?report=${report.id}`}>View full report</Link>
          </Button>
        </div>
      ) : (
        <div className="mt-2">
          <p className="text-sm text-muted-foreground">
            See how this resume would read to an applicant tracking system.
          </p>
          <Button className="mt-3 w-full" onClick={() => run.mutate({ jobId, resumeId })}>
            Run ATS check
          </Button>
          {run.isError && <p className="mt-2 text-xs text-destructive">{run.error.message}</p>}
        </div>
      )}
    </section>
  )
}