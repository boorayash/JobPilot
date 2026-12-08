import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { api } from "@/lib/api"
import { useAuth, type User } from "@/stores/auth"

export const useRoleOptions = () =>
  useQuery({
    queryKey: ["roles"],
    queryFn: async () => (await api<{ roles: string[] }>("/auth/roles")).roles,
    staleTime: Infinity,
  })

export function useSaveRoles() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (roles: string[]) =>
      api<User>("/auth/me/roles", { method: "PATCH", json: { preferred_roles: roles } }),
    onSuccess: (user) => {
      useAuth.getState().setSession(user)
      qc.invalidateQueries({ queryKey: ["discover"] })
    },
  })
}