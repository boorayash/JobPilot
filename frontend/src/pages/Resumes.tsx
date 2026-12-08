import { useRef, useState } from "react"
import { Link } from "react-router-dom"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { useRoleOptions, useSaveRoles } from "@/features/auth/roles"
import {
  useActivateResume,
  useDeleteResume,
  useResumes,
  useUploadResume,
  type Resume,
} from "@/features/resumes/api"
import { ApiError } from "@/lib/api"
import { timeAgo } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAuth } from "@/stores/auth"

const errText = (e: unknown) => (e instanceof ApiError ? e.message : "Something went wrong. Please try again.")

function ResumeCard({ resume, onlyOne }: { resume: Resume; onlyOne: boolean }) {
  const activate = useActivateResume()
  const remove = useDeleteResume()
  const [confirming, setConfirming] = useState(false)
  const skills = resume.parsed_skills?.skills ?? []
  const years = resume.parsed_skills?.experience_years
  const busy = activate.isPending || remove.isPending
  const deleteBlocked = onlyOne || resume.is_active
  const blockedReason = onlyOne ? "You need at least one resume" : "Make another resume active first"
  const error = activate.error ?? remove.error

  return (
    <article
      className={cn(
        "flex items-start justify-between gap-4 rounded-[18px] border bg-card p-4",
        resume.is_active ? "border-white/35" : "border-border",
      )}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="truncate text-[15px] font-semibold">{resume.name}</h3>
          <span
            className={cn(
              "rounded-full px-2 py-0.5 text-[11px]",
              resume.is_active ? "bg-success/15 text-success" : "bg-secondary text-muted-foreground",
            )}
          >
            {resume.is_active ? "Active" : "Inactive"}
          </span>
        </div>
        <div className="mt-1 text-xs text-muted-foreground">
          Uploaded {timeAgo(resume.created_at)}
          {years !== undefined && ` · ${years} ${years === 1 ? "year" : "years"} of experience`}
        </div>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {skills.slice(0, 6).map((s) => (
            <span key={s} className="rounded-full bg-secondary px-2.5 py-1 text-xs">
              {s}
            </span>
          ))}
          {skills.length > 6 && (
            <span className="px-1 py-1 text-xs text-muted-foreground">+{skills.length - 6} more</span>
          )}
        </div>
        {error && (
          <p role="alert" className="mt-2 text-xs text-destructive">
            {errText(error)}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col items-end gap-2 text-[13px]">
        {resume.is_active ? (
          <span className="text-muted-foreground">In use</span>
        ) : (
          <button
            type="button"
            disabled={busy}
            onClick={() => activate.mutate(resume.id)}
            className="font-semibold hover:underline disabled:opacity-50"
          >
            {activate.isPending ? "Switching…" : "Make active"}
          </button>
        )}
        {confirming ? (
          <span className="flex gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => remove.mutate(resume.id)}
              className="font-semibold text-destructive hover:underline disabled:opacity-50"
            >
              {remove.isPending ? "Deleting…" : "Confirm delete"}
            </button>
            <button type="button" onClick={() => setConfirming(false)} className="text-muted-foreground hover:underline">
              Cancel
            </button>
          </span>
        ) : (
        <button
            type="button"
            disabled={deleteBlocked}
            title={deleteBlocked ? blockedReason : undefined}
            onClick={() => setConfirming(true)}
            className="text-muted-foreground hover:text-destructive disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:text-muted-foreground"
        >
            Delete
        </button>
        )}
      </div>
    </article>
  )
}

function UploadBox() {
  const upload = useUploadResume()
  const fileRef = useRef<HTMLInputElement>(null)
  const [name, setName] = useState("")
  const [localError, setLocalError] = useState<string | null>(null)

  function onPick(file: File | undefined) {
    if (!file) return
    setLocalError(null)
    if (!file.name.toLowerCase().endsWith(".pdf")) return setLocalError("Only PDF files are supported.")
    if (file.size > 5 * 1024 * 1024) return setLocalError("That file is larger than 5 MB.")
    upload.mutate({ file, name }, { onSuccess: () => setName("") })
    if (fileRef.current) fileRef.current.value = ""
  }

  const error = localError ?? (upload.error ? errText(upload.error) : null)

  return (
    <section className="flex flex-col gap-3 rounded-[18px] border border-dashed border-input p-4">
      <div>
        <div className="text-sm font-semibold">Upload another resume</div>
        <div className="text-xs text-muted-foreground">PDF only, up to 5 MB. Reading takes a few seconds.</div>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="rname" className="text-xs text-muted-foreground">
          Label (optional)
        </Label>
        <Input
          id="rname"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Data Resume"
          className="h-10 rounded-xl"
        />
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => onPick(e.target.files?.[0])}
      />
      <Button
        type="button"
        variant="outline"
        disabled={upload.isPending}
        onClick={() => fileRef.current?.click()}
        className="h-10 rounded-xl font-semibold"
      >
        {upload.isPending ? "Reading your resume…" : "Choose PDF"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </section>
  )
}

function RolesPanel() {
  const user = useAuth((s) => s.user)
  const options = useRoleOptions()
  const save = useSaveRoles()
  const saved = user?.preferred_roles ?? []
  const [selected, setSelected] = useState<string[]>(saved)
  const dirty = [...selected].sort().join("|") !== [...saved].sort().join("|")

  const toggle = (role: string) =>
    setSelected((cur) => (cur.includes(role) ? cur.filter((r) => r !== role) : [...cur, role]))

  return (
    <section className="flex flex-col gap-4 rounded-[18px] border border-border bg-card p-4">
      <div>
        <h2 className="text-[15px] font-semibold">Preferred roles</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Pick as many as you like. Discover matches these against job titles.
        </p>
      </div>
      {options.isLoading && <p className="text-xs text-muted-foreground">Loading…</p>}
      {options.error && <p className="text-xs text-destructive">{errText(options.error)}</p>}
      <div className="flex flex-wrap gap-2">
        {options.data?.map((role) => {
          const on = selected.includes(role)
          return (
            <button
              key={role}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(role)}
              className={cn(
                "rounded-full border px-3 py-1.5 text-[13px] transition-colors",
                on ? "border-zinc-200 bg-white/10 text-foreground" : "border-input text-muted-foreground hover:text-foreground",
              )}
            >
              {role}
            </button>
          )
        })}
      </div>
      <Button
        type="button"
        disabled={!dirty || save.isPending}
        onClick={() => save.mutate(selected)}
        className="h-10 rounded-xl font-semibold"
      >
        {save.isPending ? "Saving…" : "Save roles"}
      </Button>
      {save.isSuccess && !dirty && <p className="text-xs text-success">Saved.</p>}
      {save.error && <p className="text-xs text-destructive">{errText(save.error)}</p>}
    </section>
  )
}

export default function Resumes() {
  const { data: resumes, isLoading, error } = useResumes()

  return (
    <div className="flex flex-col gap-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight">Resumes and roles</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            The active resume is used for matching. Roles decide which jobs show up on Discover.
          </p>
        </div>
        {resumes && resumes.length > 0 && (
          <Button asChild className="h-10 rounded-xl font-semibold">
            <Link to="/discover">Go to Discover</Link>
          </Button>
        )}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1fr_340px]">
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-[15px] font-semibold">Your resumes</h2>
            {resumes && <span className="text-xs text-muted-foreground">{resumes.length} uploaded</span>}
          </div>
          {isLoading && <p className="text-sm text-muted-foreground">Loading…</p>}
          {error && <p className="text-sm text-destructive">{errText(error)}</p>}
          {resumes?.length === 0 && (
            <p className="text-sm text-muted-foreground">Upload your first resume to start matching. Then pick your roles and head to Discover.</p>
          )}
          {resumes?.map((r) => (
            <ResumeCard key={r.id} resume={r} onlyOne={resumes.length === 1} />
          ))}
          <UploadBox />
        </div>

        <aside className="flex flex-col gap-4">
          <RolesPanel />
        </aside>
      </div>
    </div>
  )
}