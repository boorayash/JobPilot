import { Link, useSearchParams } from "react-router-dom"
import { MessagesSquare } from "lucide-react"

import { PageHeader } from "@/components/PageHeader"
import { Button } from "@/components/ui/button"
import { useInterviewSessions } from "@/features/interview/api"
import { SessionView } from "@/features/interview/SessionView"
import { cn } from "@/lib/utils"

export default function Interview() {
  const { data: sessions, isLoading } = useInterviewSessions()
  const [params] = useSearchParams()
  // The URL wins, so a session you just created opens before the list refetches.
  const sessionId = params.get("session") ?? sessions?.[0]?.id ?? null

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        icon={MessagesSquare}
        title="Interview Prep"
        description="Practice questions written from a real posting, graded on a rubric."
      />

      {isLoading && !sessionId ? (
        <p className="text-sm text-muted-foreground">Loading your sessions…</p>
      ) : !sessionId ? (
        <div className="mx-auto max-w-md py-12 text-center">
          <h2 className="text-lg font-semibold">Start your first practice session</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Open any job in Discover and start practice to get questions written from that posting.
          </p>
          <Button asChild className="mt-4 h-10 rounded-xl font-semibold">
            <Link to="/discover">Go to Discover</Link>
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
          <nav className="h-fit rounded-[18px] border border-border bg-card p-2">
            <p className="px-2 pb-2 pt-1 text-xs text-muted-foreground">Your sessions</p>
            {sessions?.map((s) => (
              <Link
                key={s.id}
                to={{ search: `?session=${s.id}` }}
                replace
                className={cn(
                  "block rounded-xl px-2.5 py-2 text-sm hover:bg-accent/60",
                  s.id === sessionId && "bg-accent",
                )}
              >
                <span className="block truncate font-medium">{s.job.title}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {s.job.company ?? "Pasted job"} · {s.answered} of {s.total}
                  {s.average_score !== null && ` · avg ${Math.round(s.average_score)}`}
                </span>
              </Link>
            ))}
          </nav>
          <SessionView key={sessionId} sessionId={sessionId} />
        </div>
      )}
    </div>
  )
}