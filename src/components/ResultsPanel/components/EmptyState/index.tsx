import type { ReactNode } from 'react'

interface EmptyStateProps {
  icon: ReactNode
  text: string
}

export function EmptyState({ icon, text }: EmptyStateProps) {
  return (
    <div className="mx-4 flex min-h-60 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/60 px-6 text-center text-sm text-muted-foreground">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">{icon}</div>
      {text}
    </div>
  )
}
