import { cn } from "@/lib/utils"

function tone(score: number) {
  if (score >= 80) return "border-success"
  if (score >= 60) return "border-tier-good"
  return "border-tier-stretch"
}

export function ScoreRing({ score, size = 46, className }: { score: number; size?: number; className?: string }) {
  return (
    <div
      className={cn("flex shrink-0 items-center justify-center rounded-full border-4 font-medium", tone(score), className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
    >
      {Math.round(score)}
    </div>
  )
}