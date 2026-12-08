import { create } from "zustand"
import { persist } from "zustand/middleware"

type UiState = {
  view: "cards" | "list"
  setView: (view: "cards" | "list") => void
}

export const useUi = create<UiState>()(
  persist((set) => ({ view: "cards", setView: (view) => set({ view }) }), { name: "jobpilot-ui" }),
)