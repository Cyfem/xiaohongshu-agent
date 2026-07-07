import type { ReactNode } from 'react'
import styles from './style.module.css'

interface FieldProps {
  label: string
  children: ReactNode
}

/** 配置面板中的统一字段容器，保持 label 与输入控件的视觉结构一致。 */
export function Field({ label, children }: FieldProps) {
  return (
    <label className={styles.field}>
      <span className={styles.fieldLabel}>{label}</span>
      {children}
    </label>
  )
}
