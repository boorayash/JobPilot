import { useState } from "react"

import { ScoreRing } from "@/components/ScoreRing"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"
import { useInterviewSession, useSubmitAnswer, type Answer } from "./api"

const MIN_CHARS = 20
const MAX_CHARS = 3000
const KIND: Record<string, { label: string; cls: string }> = {
  technical: { label: "Technical", cls: "bg-tier-good/10 text-tier-good" },
  role: { label: "Role", cls: "bg-white/10 text-zinc-200" },
  behavioral: { label: "Behavioral", cls: "bg-success/10 text-success" },
}

function Result({ answer }: { answer: Answer }) {
  const e = answer.evaluation
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-muted-foreground">
        {answer.answer}
      </p>

      <div className="flex items-center gap-4 border-t border-border pt-4">
        <ScoreRing score={e.score} size={56} />
        <div>
          <p className="font-semibold">{e.label}</p>
          <p className="text-xs text-muted-foreground">{e.word_count} words</p>
        </div>
      </div>

      <div className="grid gap-3">
        {e.parts.map((p) => {
          const ratio = p.max_points ? p.points / p.max_points : 0
          return (
            <div key={p.label}>
              <div className="flex justify-between text-sm">
                <span>{p.label}</span>
                <span>
                  {Math.round(p.points)} / {p.max_points}
                </span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-border">
                <div
                  className={cn("h-full rounded-full", ratio >= 0.8 ? "bg-success" : "bg-tier-stretch")}
                  style={{ width: `${ratio * 100}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <div>
        <p className="mb-2 text-sm font-semibold">What a strong answer covers</p>
        <ul className="grid gap-1 text-sm">
          {e.key_points.map((k) => (
            <li key={k.text} className={k.covered ? "" : "text-muted-foreground"}>
              <span className={k.covered ? "text-success" : ""}>{k.covered ? "✓" : "–"}</span> {k.text}
            </li>
          ))}
        </ul>
      </div>

      <div className="grid gap-1.5 text-sm">
        <p>
          <span className="font-semibold">Feedback.</span> <span className="text-muted-foreground">{e.feedback}</span>
        </p>
        <p>
          <span className="font-semibold">Next time.</span>{" "}
          <span className="text-muted-foreground">{e.improvement}</span>
        </p>
      </div>
    </div>
  )
}

export function SessionView({ sessionId }: { sessionId: string }) {
  const { data: session, error } = useInterviewSession(sessionId)
  const submit = useSubmitAnswer(sessionId)
  const [activeId, setActiveId] = useState<string | null>(null)
  const [draft, setDraft] = useState("")
  const [retrying, setRetrying] = useState(false)

  if (error) return <p role="alert" className="text-sm text-destructive">{error.message}</p>
  if (!session) return <div className="h-64 animate-pulse rounded-[18px] bg-card" />

  const { questions, answers } = session
  const firstUnanswered = (from = 0) => questions.slice(from).find((q) => !answers[q.id])
  const current = questions.find((q) => q.id === activeId) ?? firstUnanswered() ?? questions[0]
  const idx = questions.indexOf(current)
  const answer = answers[current.id]
  const showResult = !!answer && !retrying
  const next = firstUnanswered(idx + 1) ?? firstUnanswered()
  const scores = Object.values(answers).map((a) => a.evaluation.score)
  const average = scores.length ? Math.round(scores.reduce((s, n) => s + n, 0) / scores.length) : null
  const kind = KIND[current.kind] ?? KIND.role

  const go = (id: string) => {
    setActiveId(id)
    setDraft("")
    setRetrying(false)
    submit.reset()
  }
  const send = () =>
    submit.mutate(
      { questionId: current.id, answer: draft },
      {
        onSuccess: () => {
          setActiveId(current.id) // stay on this question to read the feedback
          setRetrying(false)
          setDraft("")
        },
      },
    )

  return (
    <div className="grid gap-4">
      <section className="flex items-center justify-between gap-3 rounded-[18px] border border-border bg-card p-4">
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold">{session.job.title}</p>
          <p className="truncate text-xs text-muted-foreground">
            {session.job.company ? `${session.job.company} · ` : ""}practice session
            {average !== null && ` · average ${average}`}
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {questions.map((q, i) => (
            <button
              key={q.id}
              type="button"
              aria-label={`Question ${i + 1}`}
              onClick={() => go(q.id)}
              className={cn(
                "size-2.5 rounded-full",
                answers[q.id] ? "bg-foreground" : "bg-border",
                q.id === current.id && "ring-2 ring-foreground/40 ring-offset-2 ring-offset-card",
              )}
            />
          ))}
        </div>
      </section>

      <section className="rounded-[18px] border border-border bg-card p-5">
        <div className="mb-2 flex items-center gap-2">
          <span className={cn("rounded-full px-2.5 py-0.5 text-[11px] font-semibold", kind.cls)}>{kind.label}</span>
          <span className="text-xs text-muted-foreground">
            Question {idx + 1} of {questions.length}
            {current.skill && ` · ${current.skill}`}
          </span>
        </div>
        <p className="mb-4 text-[15px]">{current.text}</p>

        {showResult ? (
          <>
            <Result answer={answer} />
            <div className="mt-5 flex flex-wrap gap-2">
              {next && (
                <Button className="h-10 rounded-xl font-semibold" onClick={() => go(next.id)}>
                  Next question
                </Button>
              )}
              <Button
                variant="outline"
                className="h-10 rounded-xl"
                onClick={() => {
                  setDraft(answer.answer)
                  setRetrying(true)
                }}
              >
                Try this one again
              </Button>
            </div>
          </>
        ) : (
          <div className="grid gap-2">
            <Textarea
              value={draft}
              maxLength={MAX_CHARS}
              onChange={(e) => setDraft(e.target.value)}
              placeholder="Write your answer the way you'd say it in an interview."
              className="min-h-36 rounded-xl"
            />
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span>
                {draft.trim().length < MIN_CHARS ? "Write at least a couple of sentences." : `${draft.length} / ${MAX_CHARS}`}
              </span>
              <span className="flex gap-2">
                {retrying && (
                  <Button variant="outline" className="h-10 rounded-xl" onClick={() => go(current.id)}>
                    Cancel
                  </Button>
                )}
                <Button
                  className="h-10 rounded-xl font-semibold"
                  disabled={draft.trim().length < MIN_CHARS || submit.isPending}
                  onClick={send}
                >
                  {submit.isPending ? "Grading…" : "Submit answer"}
                </Button>
              </span>
            </div>
            {submit.isError && <p className="text-xs text-destructive">{submit.error.message}</p>}
          </div>
        )}
      </section>

      <section className="grid gap-1 rounded-[18px] border border-border bg-card p-2">
        {questions
          .filter((q) => q.id !== current.id)
          .map((q) => {
            const a = answers[q.id]
            return (
              <button
                key={q.id}
                type="button"
                onClick={() => go(q.id)}
                className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm hover:bg-accent/60"
              >
                <span className="min-w-0 truncate text-muted-foreground">
                  {questions.indexOf(q) + 1} · {q.text}
                </span>
                <span className={cn("shrink-0 text-xs", a ? "font-semibold" : "text-muted-foreground")}>
                  {a ? a.evaluation.score : "Not answered"}
                </span>
              </button>
            )
          })}
      </section>
    </div>
  )
}