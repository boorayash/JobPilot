export const PASSWORD_RULES: [string, (p: string) => boolean][] = [
  ["8+ characters", (p) => p.length >= 8],
  ["Uppercase", (p) => /[A-Z]/.test(p)],
  ["Lowercase", (p) => /[a-z]/.test(p)],
  ["A number", (p) => /\d/.test(p)],
  ["A special character", (p) => /[^A-Za-z0-9]/.test(p)],
]

export const passwordOk = (p: string) => PASSWORD_RULES.every(([, test]) => test(p))