import type { ReactNode } from "react"
import type { LucideIcon } from "lucide-react"

export function PageHeader({
  icon: Icon,
  title,
  description,
  children,
}: {
  icon: LucideIcon
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <header className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3.5">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-border bg-secondary text-muted-foreground">
          <Icon className="size-[18px]" />
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
          {description && <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>}
        </div>
        {children && <div className="ml-auto flex flex-wrap items-center gap-3">{children}</div>}
      </div>
      <div className="-mx-4 h-px bg-border sm:-mx-6 md:-mx-7" />
    </header>
  )
}