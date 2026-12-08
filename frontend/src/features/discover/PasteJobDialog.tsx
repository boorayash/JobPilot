import { useRef, useState } from "react"
import { Segmented } from "@/components/Segmented"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { usePasteJob } from "@/features/jobs/api"
import { ApiError } from "@/lib/api"

const MIN_CHARS = 40
const MAX_CHARS = 20_000
const MAX_PDF_BYTES = 5 * 1024 * 1024

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  resume: { id: string; name: string } | null
}

export function PasteJobDialog({ open, onOpenChange, resume }: Props) {
  const paste = usePasteJob()
  const fileRef = useRef<HTMLInputElement>(null)
  const [kind, setKind] = useState<"text" | "file">("text")
  const [text, setText] = useState("")
  const [file, setFile] = useState<File | null>(null)
  const [localError, setLocalError] = useState<string | null>(null)

  function reset() {
    setText("")
    setFile(null)
    setLocalError(null)
    paste.reset()
  }

  function handleOpenChange(next: boolean) {
    onOpenChange(next)
    if (!next) reset()
  }

  function submit() {
    if (!resume) return
    setLocalError(null)
    if (kind === "text") {
      const t = text.trim()
      if (t.length < MIN_CHARS) return setLocalError("Paste the full job description, not just the title.")
      if (t.length > MAX_CHARS) return setLocalError("That is over 20,000 characters. Trim it down.")
      paste.mutate({ text: t, file: null, resumeId: resume.id })
    } else {
      if (!file) return setLocalError("Choose a PDF first.")
      if (!file.name.toLowerCase().endsWith(".pdf")) return setLocalError("Only PDF files are supported.")
      if (file.size > MAX_PDF_BYTES) return setLocalError("That file is larger than 5 MB.")
      paste.mutate({ text: null, file, resumeId: resume.id })
    }
  }

  const result = paste.data
  const error = localError ?? (paste.error instanceof ApiError ? paste.error.message : paste.error ? "Something went wrong. Please try again." : null)
  const strong = result?.match?.strong_matches.strong ?? []
  const missing = result?.match?.strong_matches.missing ?? []

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{result ? "Job added" : "Paste a job"}</DialogTitle>
          <DialogDescription>
            {result
              ? "It is saved privately and now appears in Discover. Low scores are under “Show them”."
              : "Only you can see jobs you paste. Jobs from public boards are shared with everyone."}
          </DialogDescription>
        </DialogHeader>

        {result ? (
          <div className="flex flex-col gap-4">
            <p className="text-sm text-muted-foreground">
              {result.parsed.title ?? "Untitled"}
              {result.parsed.company ? ` · ${result.parsed.company}` : ""}
            </p>
            {result.match ? (
              <>
                <div className="flex items-baseline gap-3">
                  <span className="text-4xl font-semibold">{Math.round(result.match.final_score * 100)}%</span>
                  <span className="text-sm text-muted-foreground">match with {resume?.name}</span>
                </div>
                <p className="text-sm">
                  You have {strong.length} of {strong.length + missing.length} required skills.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {strong.map((s) => (
                    <span key={s} className="rounded-md bg-success/10 px-2 py-0.5 text-xs text-success">
                      {s}
                    </span>
                  ))}
                  {missing.map((s) => (
                    <span key={s} className="rounded-md border border-dashed border-input px-2 py-px text-xs text-muted-foreground">
                      {s}
                    </span>
                  ))}
                </div>
              </>
            ) : (
              <p role="alert" className="text-sm text-destructive">
                {result.matchError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={reset}>
                Paste another
              </Button>
              <Button onClick={() => handleOpenChange(false)}>Done</Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            <Segmented
              label="Input type"
              value={kind}
              onChange={setKind}
              options={[
                ["text", "Paste text"],
                ["file", "Upload PDF"],
              ]}
            />

            {kind === "text" ? (
              <div className="flex flex-col gap-1.5">
                <Textarea
                    aria-label="Job description"
                    value={text}
                    onChange={(e) => setText(e.target.value)}
                    placeholder="Paste the full job description here…"
                    className="h-60 resize-none overflow-y-auto field-sizing:fixed"
                />
                <span className="text-right text-xs text-muted-foreground">
                  {text.trim().length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  className="hidden"
                  onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                />
                <Button type="button" variant="outline" onClick={() => fileRef.current?.click()}>
                  Choose PDF
                </Button>
                <span className="truncate text-sm text-muted-foreground">{file?.name ?? "No file chosen"}</span>
              </div>
            )}

            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-muted-foreground">
                {resume ? `Scored against ${resume.name}.` : "Upload a resume first."}
              </span>
              <Button disabled={paste.isPending || !resume} onClick={submit} className="font-semibold">
                {paste.isPending ? "Reading the job…" : "Analyze job"}
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}