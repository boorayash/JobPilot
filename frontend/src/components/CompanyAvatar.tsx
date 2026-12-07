import { useState } from "react"

const COLORS = ["#2B2F4A", "#1F3A36", "#3A2A2A", "#2E3A4D", "#3A3A24", "#33263F", "#243A3F", "#40302A"]

function hash(s: string) {
  let h = 0
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return h
}

function initials(name: string) {
  const words = name.replace(/[^\p{L}\p{N} ]/gu, "").split(/\s+/).filter(Boolean)
  return ((words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "")).toUpperCase()
}

type Props = { name: string; logoUrl?: string | null; size?: number }

export function CompanyAvatar({ name, logoUrl, size = 40 }: Props) {
  const [failed, setFailed] = useState(false)
  const style = { width: size, height: size }

  if (logoUrl && !failed) {
    return (
      <img
        src={logoUrl}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="shrink-0 rounded-full bg-white object-contain"
        style={style}
      />
    )
  }
  return (
    <div
      className="flex shrink-0 items-center justify-center rounded-full text-[13px] font-bold"
      style={{ ...style, background: COLORS[hash(name) % COLORS.length] }}
    >
      {initials(name)}
    </div>
  )
}