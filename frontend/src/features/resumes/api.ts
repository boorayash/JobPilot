import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"

export type Resume = {
  id: string
  name: string
  is_active: boolean
  parsed_skills: { skills?: string[]; experience_years?: number }
  created_at: string
}

const KEY = ["resumes"] as const

export const useResumes = () => useQuery({ queryKey: KEY, queryFn: () => api<Resume[]>("/resumes") })

// Anything that changes which resume is active or which exist also changes Discover.
function useRefresh() {
  const qc = useQueryClient()
  return () =>
    Promise.all([qc.invalidateQueries({ queryKey: KEY }), qc.invalidateQueries({ queryKey: ["discover"] })])
}

export function useUploadResume() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: ({ file, name }: { file: File; name: string }) => {
      const form = new FormData()
      form.append("file", file)
      if (name.trim()) form.append("name", name.trim())
      return api("/resumes", { method: "POST", form })
    },
    onSuccess: refresh,
  })
}

export function useActivateResume() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api(`/resumes/${id}/activate`, { method: "PATCH" }),
    onSuccess: refresh,
  })
}

export function useDeleteResume() {
  const refresh = useRefresh()
  return useMutation({
    mutationFn: (id: string) => api(`/resumes/${id}`, { method: "DELETE" }),
    onSuccess: refresh,
  })
}