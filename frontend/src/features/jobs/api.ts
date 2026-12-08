import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api, ApiError } from "@/lib/api"

type Parsed = { title?: string | null; company?: string | null }
type PasteResponse = { id: string; parsed: Parsed }
export type MatchResult = {
  final_score: number
  strong_matches: { strong?: string[]; missing?: string[] }
}

export type PasteOutcome = { parsed: Parsed; match: MatchResult | null; matchError: string | null }

export function usePasteJob() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: async (input: { text: string | null; file: File | null; resumeId: string }): Promise<PasteOutcome> => {
      const form = new FormData()
      if (input.file) form.append("file", input.file)
      else if (input.text) form.append("text", input.text)

      // Step 1: read the job (uses the LLM, takes a few seconds). If this fails, nothing was saved.
      const job = await api<PasteResponse>("/jobs", { method: "POST", form })

      // Step 2: score it against the chosen resume. The job is already saved even if this fails.
      try {
        const match = await api<MatchResult>("/matches", {
          method: "POST",
          json: { candidate_id: input.resumeId, job_id: job.id },
        })
        return { parsed: job.parsed, match, matchError: null }
      } catch (e) {
        return {
          parsed: job.parsed,
          match: null,
          matchError: e instanceof ApiError ? e.message : "Could not score this job.",
        }
      }
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["discover"] }),
  })
}

export type JobSkill = { name: string; have: boolean }

export type JobDetailData = {
  job: {
    id: string
    title: string
    company: string | null
    source: string
    source_url: string | null
    company_logo_url: string | null
    is_private: boolean
    experience_years_required: number | null
    responsibilities: string[]
  }
  match: {
    resume: { id: string; name: string }
    candidate_years: number
    weighted_score: number
    similarity_score: number
    final_score: number
    tier: string
    breakdown: {
      skills_overlap: number
      experience_fit: number | null
      similarity: number
      weights: { skills: number; experience: number; similarity: number }
    }
    required_skills: JobSkill[]
    preferred_skills: JobSkill[]
    suggested_resume: { id: string; name: string; final_score: number; tier: string } | null
  }
}

export function useJobDetail(jobId: string | null, resumeId: string | null) {
  const qs = resumeId ? `?resume_id=${encodeURIComponent(resumeId)}` : ""
  return useQuery({
    queryKey: ["job", jobId, resumeId],
    queryFn: () => api<JobDetailData>(`/jobs/${jobId}${qs}`),
    enabled: !!jobId,
  })
}