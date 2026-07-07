import { X } from 'lucide-react'
import type { ImageLightboxProps } from '@/types/components'
import styles from './style.module.css'

export function ImageLightbox({ url, onClose }: ImageLightboxProps) {
  if (!url) return null

  return (
    <div className={styles.imageLightbox} onClick={onClose}>
      <button
        className={styles.closeButton}
        onClick={onClose}
        aria-label="关闭图片预览"
      >
        <X className={styles.closeIcon} />
      </button>
      <img
        src={url}
        alt=""
        className={styles.image}
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  )
}
