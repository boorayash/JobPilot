import { Link, useSearchParams } from "react-router-dom"
import { ScanSearch } from "lucide-react"

import { PageHeader } from "@/components/PageHeader"
import { Button } from "@/components/ui/button"
import { useAtsReports, useRunAts } from "@/features/ats/api"
import { ReportView } from "@/features/ats/ReportView"
import { cn } from "@/lib/utils"

export default function ATS() {
  const { data: reports, isLoading } = useAtsReports()
  const [params] = useSearchParams()
  const run = useRunAts()
  const selected = reports?.find((r) => r.id === params.get("report")) ?? reports?.[0]

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={ScanSearch}
        title="ATS Analyzer"
        description="See how your resume reads to an applicant tracking system, job by job."
      />

      {isLoading ? (
        <p className="text-sm text-muted-foreground">Loading your checks…</p>
      ) : !selected ? (
        <div className="mx-auto max-w-md py-12 text-center">
          <h2 className="text-lg font-semibold">Start your first ATS check</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Open any job in Discover and run an ATS check to see how your resume reads to a tracking system.
          </p>
          <Button asChild className="mt-4 h-10 rounded-xl font-semibold">
            <Link to="/discover">Go to Discover</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav className="h-fit rounded-[18px] border border-border bg-card p-2">
            <p className="px-2 pb-2 pt-1 text-xs text-muted-foreground">Your checks</p>
            {reports!.map((r) => (
              <Link
                key={r.id}
                to={{ search: `?report=${r.id}` }}
                replace
                className={cn(
                  "flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-sm hover:bg-accent/60",
                  r.id === selected.id && "bg-accent",
                )}
              >
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.job.title}</span>
                  <span className="block truncate text-xs text-muted-foreground">{r.job.company ?? "Pasted job"}</span>
                </span>
                <span className="font-semibold">{Math.round(r.score)}</span>
              </Link>
            ))}
          </nav>

          <ReportView
            report={selected}
            rerunning={run.isPending}
            error={run.isError ? run.error.message : undefined}
            onRerun={() => run.mutate({ jobId: selected.job.id, resumeId: selected.resume.id })}
          />
        </div>
      )}
    </div>
  )
}