export function timeAgo(iso: string) {
  const hasZone = /Z$|[+-]\d\d:?\d\d$/.test(iso)
  const seconds = (Date.now() - new Date(hasZone ? iso : iso + "Z").getTime()) / 1000
  const units: [number, string][] = [
    [31536000, "year"],
    [2592000, "month"],
    [86400, "day"],
    [3600, "hour"],
    [60, "minute"],
  ]
  for (const [size, name] of units) {
    const n = Math.floor(seconds / size)
    if (n >= 1) return `${n} ${name}${n > 1 ? "s" : ""} ago`
  }
  return "just now"
}