import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api"

export type KeyPointResult = { text: string; covered: boolean }
export type ScorePart = { label: string; points: number; max_points: number }
export type Evaluation = {
  score: number
  label: string
  key_points: KeyPointResult[]
  parts: ScorePart[]
  word_count: number
  feedback: string
  improvement: string
}
export type Answer = { question_id: string; answer: string; evaluation: Evaluation }
export type Question = { id: string; text: string; kind: string; skill: string | null }
type JobRef = { id: string; title: string; company: string | null }
export type Session = {
  id: string
  job: JobRef
  questions: Question[]
  answers: Record<string, Answer>
  created_at: string
}
export type SessionSummary = {
  id: string
  job: JobRef
  total: number
  answered: number
  average_score: number | null
  created_at: string
}

export function useInterviewSessions(jobId?: string | null) {
  const qs = jobId ? `?job_id=${encodeURIComponent(jobId)}` : ""
  return useQuery({
    queryKey: ["interview", "sessions", jobId ?? null],
    queryFn: () => api<SessionSummary[]>(`/interview/sessions${qs}`),
  })
}

export function useInterviewSession(id: string | null) {
  return useQuery({
    queryKey: ["interview", "session", id],
    queryFn: () => api<Session>(`/interview/sessions/${id}`),
    enabled: !!id,
  })
}

export function useStartSession() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (jobId: string) => api<Session>("/interview/sessions", { method: "POST", json: { job_id: jobId } }),
    onSuccess: (s) => {
      qc.setQueryData(["interview", "session", s.id], s)
      qc.invalidateQueries({ queryKey: ["interview", "sessions"] })
    },
  })
}

export function useSubmitAnswer(sessionId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { questionId: string; answer: string }) =>
      api<Answer>(`/interview/sessions/${sessionId}/answers`, {
        method: "POST",
        json: { question_id: v.questionId, answer: v.answer },
      }),
    onSuccess: (a) => {
      qc.setQueryData<Session>(
        ["interview", "session", sessionId],
        (s) => s && { ...s, answers: { ...s.answers, [a.question_id]: a } },
      )
      qc.invalidateQueries({ queryKey: ["interview", "sessions"] })
    },
  })
}