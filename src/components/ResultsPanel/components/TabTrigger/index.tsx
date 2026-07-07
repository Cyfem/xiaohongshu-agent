import * as Tabs from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'
import styles from './style.module.css'

interface TabTriggerProps {
  value: string
  children: ReactNode
}

export function TabTrigger({ value, children }: TabTriggerProps) {
  return (
    <Tabs.Trigger
      value={value}
      className={styles.tabTrigger}
    >
      {children}
    </Tabs.Trigger>
  )
}
