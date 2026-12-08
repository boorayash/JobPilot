import { cn } from "@/lib/utils"

type Props<T extends string> = {
  value: T
  onChange: (v: T) => void
  options: [T, string][]
  label: string
}

export function Segmented<T extends string>({ value, onChange, options, label }: Props<T>) {
  return (
    <div role="group" aria-label={label} className="flex rounded-[10px] border border-border bg-background p-[3px]">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={cn(
            "rounded-[7px] px-3 py-1.5 text-xs font-semibold",
            value === v ? "bg-secondary text-foreground" : "text-muted-foreground hover:text-foreground",
          )}
        >
          {text}
        </button>
      ))}
    </div>
  )
}