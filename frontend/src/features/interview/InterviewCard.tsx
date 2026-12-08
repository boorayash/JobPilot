import { useNavigate } from "react-router-dom"

import { Button } from "@/components/ui/button"
import { useInterviewSessions, useStartSession } from "./api"

export function InterviewCard({ jobId }: { jobId: string }) {
  const sessions = useInterviewSessions(jobId)
  const start = useStartSession()
  const navigate = useNavigate()
  const latest = sessions.data?.[0]
  const done = !!latest && latest.answered >= latest.total

  const open = (id: string) => navigate(`/interview?session=${id}`)
  const begin = () => start.mutate(jobId, { onSuccess: (s) => open(s.id) })
  const stats = latest
    ? `${latest.answered} of ${latest.total} answered${latest.average_score !== null ? ` · average ${Math.round(latest.average_score)}` : ""}`
    : ""

  return (
    <section className="flex flex-col gap-3 rounded-[18px] border border-border bg-card p-4">
      <h2 className="text-[15px] font-semibold">Interview prep</h2>

      {start.isPending ? (
        <>
          <p className="text-xs text-muted-foreground">Writing questions from this posting…</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border">
            <div className="h-full w-1/2 animate-pulse rounded-full bg-foreground" />
          </div>
        </>
      ) : !latest ? (
        <>
          <p className="text-xs text-muted-foreground">
            Practice with 6 questions written from this posting, graded on a rubric.
          </p>
          <Button className="h-10 rounded-xl font-semibold" onClick={begin}>
            Start practice
          </Button>
        </>
      ) : done ? (
        <>
          <p className="text-xs text-muted-foreground">{stats}</p>
          <Button variant="outline" className="rounded-xl" onClick={() => open(latest.id)}>
            Review answers
          </Button>
          <Button variant="outline" className="rounded-xl" onClick={begin}>
            Practice again
          </Button>
        </>
      ) : (
        <>
          <p className="text-xs text-muted-foreground">{stats}</p>
          <div className="h-1.5 overflow-hidden rounded-full bg-border">
            <div className="h-full rounded-full bg-foreground" style={{ width: `${(latest.answered / latest.total) * 100}%` }} />
          </div>
          <Button className="h-10 rounded-xl font-semibold" onClick={() => open(latest.id)}>
            Continue practice
          </Button>
        </>
      )}

      {start.isError && <p className="text-xs text-destructive">{start.error.message}</p>}
    </section>
  )
}