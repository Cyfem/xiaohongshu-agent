import type { ReactNode } from 'react'
import styles from './style.module.css'

interface EmptyStateProps {
  icon: ReactNode
  text: string
}

/** 结果列表为空时的占位状态，避免各 tab 重复编写相同结构。 */
export function EmptyState({ icon, text }: EmptyStateProps) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.icon}>{icon}</div>
      {text}
    </div>
  )
}
