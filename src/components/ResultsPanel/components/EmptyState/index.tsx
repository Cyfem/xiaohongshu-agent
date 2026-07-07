import type { ReactNode } from 'react'
import styles from './style.module.css'

interface EmptyStateProps {
  icon: ReactNode
  text: string
}

export function EmptyState({ icon, text }: EmptyStateProps) {
  return (
    <div className={styles.emptyState}>
      <div className={styles.icon}>{icon}</div>
      {text}
    </div>
  )
}
