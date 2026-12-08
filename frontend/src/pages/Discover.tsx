import { useState } from "react"
import { Link, useLocation, useNavigate, useSearchParams } from "react-router-dom"
import { Compass, Search } from "lucide-react"
import { Segmented } from "@/components/Segmented"
import { Button } from "@/components/ui/button"
import { useDiscover } from "@/features/discover/api"
import { JobCard, JobRow } from "@/features/discover/JobViews"
import { tierStyle } from "@/features/discover/meta"
import { useResumes } from "@/features/resumes/api"
import { ApiError } from "@/lib/api"
import { cn } from "@/lib/utils"
import { useUi } from "@/stores/ui"
import { PasteJobDialog } from "@/features/discover/PasteJobDialog"
import { JobDetailDialog } from "@/features/jobs/JobDetailDialog"

const FIRST_PAGE = 24
const STEP = 12
const LOW = "Low Match"

export default function Discover() {
  const resumes = useResumes()
  const { view, setView } = useUi()
  const [mode, setMode] = useState<"active" | "best">("active")
  const [resumeId, setResumeId] = useState<string | null>(null)
  const [allJobs, setAllJobs] = useState(false)
  const [includeLow, setIncludeLow] = useState(false)
  const [limit, setLimit] = useState(FIRST_PAGE)
  const [tab, setTab] = useState<string | null>(null)
  const [query, setQuery] = useState("")
  const [pasteOpen, setPasteOpen] = useState(false)

  const list = resumes.data
  const noResumes = list?.length === 0
  const validId = list?.some((r) => r.id === resumeId) ? resumeId : null
  const discover = useDiscover(
    { mode, resumeId: validId, allJobs, includeLow, limit },
    !!list && !noResumes,
  )
  const data = discover.data
  const pasteTargetId = validId ?? list?.find((r) => r.is_active)?.id ?? list?.[0]?.id
  const pasteResume = list?.find((r) => r.id === pasteTargetId) ?? null

  // Filters change what the server returns, so start from the first page again.
  const filter = <T,>(set: (v: T) => void) => (v: T) => {
    set(v)
    setLimit(FIRST_PAGE)
  }
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const location = useLocation()
  // Back to where you were; if the page was opened straight on a job link, just clear it.
  const closeJob = () => (location.key !== "default" ? navigate(-1) : setParams({}, { replace: true }))

  if (noResumes) {
    return (
      <div className="flex flex-col items-start gap-3">
        <h1 className="text-xl font-semibold tracking-tight">Discover</h1>
        <p className="text-sm text-muted-foreground">Upload a resume first so we have something to match jobs against.</p>
        <Button asChild className="h-10 rounded-xl font-semibold">
          <Link to="/resumes">Upload a resume</Link>
        </Button>
      </div>
    )
  }

  const buckets = data?.buckets ?? []
  const activeTier =
    tab && buckets.some((b) => b.tier === tab)
      ? tab
      : (buckets.find((b) => b.tier !== LOW && b.count > 0)?.tier ?? buckets[0]?.tier)
  const bucket = buckets.find((b) => b.tier === activeTier)
  const q = query.trim().toLowerCase()
  const items = (bucket?.matches ?? []).filter(
    (m) => !q || m.title.toLowerCase().includes(q) || (m.company ?? "").toLowerCase().includes(q),
  )
  const canShowMore = !!bucket && !q && bucket.matches.length < bucket.count && limit < 100
  const errorMsg = discover.error instanceof ApiError ? discover.error.message : discover.error ? "Could not load matches." : null
  const hasRoles = (data?.preferred_roles.length ?? 0) > 0

  return (
    <div className="flex flex-col gap-4">
      {/* header */}
      <div className="flex flex-wrap items-center gap-3.5">
        <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-secondary text-muted-foreground">
          <Compass className="size-[18px]" />
        </div>
        <h1 className="text-xl font-semibold tracking-tight">Discover</h1>

        <div className="ml-auto flex items-center gap-3">
          {mode === "active" && list ? (
            <>
              <label htmlFor="resume" className="text-xs text-muted-foreground">
                Matching with
              </label>
              <select
                id="resume"
                value={validId ?? list.find((r) => r.is_active)?.id ?? list[0]?.id}
                onChange={(e) => filter(setResumeId)(e.target.value)}
                className="h-9 max-w-[220px] rounded-[10px] border border-input bg-background px-3 text-[13px] font-semibold [color-scheme:dark]"
              >
                {list.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.is_active ? " (active)" : ""}
                  </option>
                ))}
              </select>
            </>
          ) : (
            <span className="text-xs text-muted-foreground">
              Best score across {data?.resumes_considered ?? list?.length ?? 0} resumes
            </span>
          )}
          <Button className="h-10 rounded-[10px] font-semibold" onClick={() => setPasteOpen(true)}>
            Paste a job
          </Button>
        </div>
      </div>

      <div className="-mx-4 h-px bg-border sm:-mx-6 md:-mx-7" />

      {/* tabs, search, view */}
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border">
        <div role="tablist" className="flex">
          {buckets.map((b) => {
            const t = tierStyle(b.tier)
            const on = b.tier === activeTier
            return (
              <button
                key={b.tier}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(b.tier)}
                className={cn(
                  "-mb-px flex items-center gap-2 border-b-2 px-3.5 py-2.5 text-sm font-semibold",
                  on ? "border-foreground text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <span className={cn("size-2 rounded-full", t.dot)} />
                {t.label}
                <span className="text-xs font-medium text-muted-foreground">{b.count}</span>
              </button>
            )
          })}
        </div>
        <div className="flex items-center gap-2.5 pb-2">
          <div className="flex h-9 w-[220px] items-center gap-2 rounded-[10px] border border-border bg-background px-2.5 text-muted-foreground">
            <Search className="size-4" />
            <input
              aria-label="Find a job"
              placeholder="Find a job"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="min-w-0 flex-1 bg-transparent text-[13px] text-foreground outline-none placeholder:text-muted-foreground"
            />
          </div>
          <Segmented
            label="View"
            value={view}
            onChange={setView}
            options={[
              ["cards", "Cards"],
              ["list", "List"],
            ]}
          />
        </div>
      </div>

      {/* filters */}
      <div className="flex flex-wrap items-center gap-3.5">
        {(list?.length ?? 0) > 1 && (
          <Segmented
            label="Which resume"
            value={mode}
            onChange={filter(setMode)}
            options={[
              ["active", "This resume"],
              ["best", "Best of all resumes"],
            ]}
          />
        )}
        {data && (
          <div className={cn("flex flex-wrap items-center gap-2", allJobs && "opacity-50")}>
            <span className="text-xs text-muted-foreground">Roles</span>
            {hasRoles ? (
              data.preferred_roles.map((r) => (
                <span key={r} className="rounded-full bg-white/10 px-2.5 py-1 text-xs font-semibold text-zinc-200">
                  {r}
                </span>
              ))
            ) : (
              <span className="text-xs text-muted-foreground">none set</span>
            )}
            <Link to="/resumes" className="text-xs font-semibold hover:underline">
              {hasRoles ? "Edit" : "Set roles"}
            </Link>
          </div>
        )}
        {hasRoles && (
          <button
            type="button"
            role="switch"
            aria-checked={allJobs}
            onClick={() => filter(setAllJobs)(!allJobs)}
            className="ml-auto flex items-center gap-2 text-xs text-muted-foreground"
          >
            <span
              aria-hidden="true"
              className={cn("relative inline-block h-[18px] w-[30px] rounded-full", allJobs ? "bg-success/40" : "bg-secondary")}
            >
              <span
                className={cn(
                  "absolute top-0.5 size-3.5 rounded-full transition-all",
                  allJobs ? "left-[14px] bg-success" : "left-0.5 bg-muted-foreground",
                )}
              />
            </span>
            Show all jobs
          </button>
        )}
      </div>

      {/* results */}
      {errorMsg && (
        <div role="alert" className="flex items-center gap-3 text-sm text-destructive">
          {errorMsg}
          <Button variant="outline" size="sm" onClick={() => discover.refetch()}>
            Retry
          </Button>
        </div>
      )}

      {!data && !errorMsg && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-[220px] animate-pulse rounded-[18px] bg-card" />
          ))}
        </div>
      )}

      {data && items.length === 0 && (
        <p className="py-8 text-center text-sm text-muted-foreground">
          {q
            ? `No jobs here match “${query.trim()}”.`
            : data.total_jobs_scored === 0
              ? hasRoles && !allJobs
                ? "Your roles filter out every job. Turn on “Show all jobs” to see everything."
                : "There are no jobs to score yet."
              : "No jobs in this tier for these filters."}
        </p>
      )}

      {data && items.length > 0 && (
        <div
          className={cn(
            discover.isPlaceholderData && "opacity-60 transition-opacity",
            view === "cards" ? "grid gap-4 sm:grid-cols-2 xl:grid-cols-3" : "flex flex-col gap-2.5",
          )}
        >
        {items.map((m, i) =>
            view === "cards" ? (
              <JobCard key={m.job_id} job={m} index={i} />
            ) : (
              <JobRow key={m.job_id} job={m} index={i} />
            ),
          )}
        </div>
      )}

      {/* footer */}
      {data && (
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-muted-foreground">
          <span>
            {bucket && !q && `Showing ${bucket.matches.length} of ${bucket.count} ${tierStyle(bucket.tier).label.toLowerCase()}es · `}
            {data.hidden_low_matches > 0 && !includeLow && (
              <>
                {data.hidden_low_matches} low matches hidden ·{" "}
                <button type="button" onClick={() => filter(setIncludeLow)(true)} className="font-semibold text-foreground hover:underline">
                  Show them
                </button>{" "}
                ·{" "}
              </>
            )}
            {includeLow && (
              <>
                <button type="button" onClick={() => filter(setIncludeLow)(false)} className="font-semibold text-foreground hover:underline">
                  Hide low matches
                </button>{" "}
                ·{" "}
              </>
            )}
            Scores are computed by code, not by the AI.
          </span>
          {canShowMore && (
            <Button variant="outline" size="sm" disabled={discover.isFetching} onClick={() => setLimit((l) => Math.min(l + STEP, 100))}>
              {discover.isFetching ? "Loading…" : `Show ${Math.min(STEP, bucket.count - bucket.matches.length)} more`}
            </Button>
          )}
        </div>
      )}
        <PasteJobDialog open={pasteOpen} onOpenChange={setPasteOpen} resume={pasteResume && { id: pasteResume.id, name: pasteResume.name }} />
        <JobDetailDialog jobId={params.get("job")} resumeId={params.get("resume")} onClose={closeJob} />
    </div>
  )
}