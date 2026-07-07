import { X } from 'lucide-react'
import type { ImageLightboxProps } from '@/types/components'
import styles from './style.module.css'

/** 全屏图片预览浮层，点击背景关闭，点击图片本身不冒泡。 */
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
