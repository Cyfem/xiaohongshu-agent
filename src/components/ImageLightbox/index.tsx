import { X } from 'lucide-react'
import type { ImageLightboxProps } from '@/types/components'

export function ImageLightbox({ url, onClose }: ImageLightboxProps) {
  if (!url) return null

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-6" onClick={onClose}>
      <button
        className="absolute right-5 top-5 inline-flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white backdrop-blur transition hover:bg-white/20"
        onClick={onClose}
        aria-label="关闭图片预览"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={url}
        alt=""
        className="max-h-full max-w-full rounded-lg object-contain shadow-soft"
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  )
}
