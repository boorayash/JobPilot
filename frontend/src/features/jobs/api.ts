import { useMutation, useQueryClient } from "@tanstack/react-query"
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