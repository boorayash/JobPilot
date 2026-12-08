// Class names are written out in full so Tailwind can see and generate them.
const TIERS = {
  "Strong Match": { label: "Strong match", dot: "bg-success", border: "border-success", bar: "bg-success", color: "var(--success)" },
  "Good Match": { label: "Good match", dot: "bg-tier-good", border: "border-tier-good", bar: "bg-tier-good", color: "var(--tier-good)" },
  "Stretch": { label: "Stretch", dot: "bg-tier-stretch", border: "border-tier-stretch", bar: "bg-tier-stretch", color: "var(--tier-stretch)" },
  "Low Match": { label: "Low match", dot: "bg-muted-foreground", border: "border-muted-foreground", bar: "bg-muted-foreground", color: "var(--muted-foreground)" },
}

export const tierStyle = (tier: string) => TIERS[tier as keyof typeof TIERS] ?? TIERS["Low Match"]

const SOURCES: Record<string, string> = {
  arbeitnow: "Arbeitnow",
  remoteok: "RemoteOK",
  remotive: "Remotive",
  pasted: "Pasted by you",
}

export const sourceLabel = (source: string) => SOURCES[source] ?? source