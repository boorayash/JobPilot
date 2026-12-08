import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { api } from "@/lib/api"

export type ResumeRef = { id: string; name: string }

export type DiscoveredJob = {
  job_id: string
  title: string
  company: string | null
  source: string
  source_url: string | null
  company_logo_url: string | null
  weighted_score: number
  similarity_score: number
  final_score: number
  tier: string
  strong_matches: { strong: string[]; missing: string[] }
  matched_resume: ResumeRef
  suggested_resume: { id: string; name: string; final_score: number; tier: string } | null
}

export type TierBucket = { tier: string; count: number; matches: DiscoveredJob[] }

export type DiscoverResponse = {
  mode: "active" | "best"
  active_resume: ResumeRef | null
  resumes_considered: number
  role_filter_applied: boolean
  preferred_roles: string[]
  total_jobs_scored: number
  hidden_low_matches: number
  buckets: TierBucket[]
}

export type DiscoverParams = {
  mode: "active" | "best"
  resumeId: string | null
  allJobs: boolean
  includeLow: boolean
  limit: number
}

export function useDiscover(p: DiscoverParams, enabled: boolean) {
  return useQuery({
    queryKey: ["discover", p],
    queryFn: () => {
      const q = new URLSearchParams({
        mode: p.mode,
        all_jobs: String(p.allJobs),
        include_low: String(p.includeLow),
        per_tier_limit: String(p.limit),
      })
      if (p.mode === "active" && p.resumeId) q.set("resume_id", p.resumeId)
      return api<DiscoverResponse>(`/matches/discover?${q}`)
    },
    placeholderData: keepPreviousData, // keep showing old results while new filters load
    enabled,
  })
}