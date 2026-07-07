import * as Tabs from '@radix-ui/react-tabs'
import type { ReactNode } from 'react'
import styles from './style.module.css'

interface TabTriggerProps {
  value: string
  children: ReactNode
}

/** 结果面板中复用的 Radix Tabs 触发器，样式由局部 CSS Modules 管理。 */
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
