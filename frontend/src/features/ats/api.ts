import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { api } from "@/lib/api"

export type AtsCheck = { key: string; label: string; points: number; max_points: number; detail: string }
export type AtsKeywords = {
  found: string[]
  implied: string[]
  missing_required: string[]
  missing_preferred: string[]
}
export type AtsSuggestion = { area: string; advice: string }
export type AtsReport = {
  id: string
  job: { id: string; title: string; company: string | null }
  resume: { id: string; name: string }
  score: number
  checks: AtsCheck[]
  keywords: AtsKeywords
  suggestions: AtsSuggestion[]
  suggestions_failed: boolean
  created_at: string
}

// The API sends naive UTC timestamps; without the Z, JS would read them as local time.
export function reportDate(report: AtsReport) {
  const iso = /[zZ]|[+-]\d\d:?\d\d$/.test(report.created_at) ? report.created_at : `${report.created_at}Z`
  return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" })
}

export function useAtsReports(filter: { jobId?: string | null; resumeId?: string | null } = {}) {
  const { jobId = null, resumeId = null } = filter
  const qs = new URLSearchParams()
  if (jobId) qs.set("job_id", jobId)
  if (resumeId) qs.set("resume_id", resumeId)
  const query = qs.toString()
  return useQuery({
    queryKey: ["ats", jobId, resumeId],
    queryFn: () => api<AtsReport[]>(`/ats/reports${query ? `?${query}` : ""}`),
  })
}

export function useRunAts() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { jobId: string; resumeId: string | null }) =>
      api<AtsReport>("/ats/analyze", { method: "POST", json: { job_id: v.jobId, resume_id: v.resumeId } }),
    onSuccess: (report) => {
      qc.setQueryData(["ats", report.job.id, report.resume.id], [report])
      qc.invalidateQueries({ queryKey: ["ats"] })
    },
  })
}