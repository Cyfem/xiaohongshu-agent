import * as Tabs from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'

interface TabTriggerProps {
  value: string
  children: ReactNode
}

export function TabTrigger({ value, children }: TabTriggerProps) {
  return (
    <Tabs.Trigger
      value={value}
      className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground outline-none transition data-[state=active]:bg-card data-[state=active]:text-brand data-[state=active]:shadow-sm"
    >
      {children}
    </Tabs.Trigger>
  )
}
