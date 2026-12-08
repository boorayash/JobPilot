// Job links come from third-party feeds, so only ever follow http(s) URLs.
export const safeHttpUrl = (u?: string | null) => (u && /^https?:\/\//i.test(u) ? u : null)