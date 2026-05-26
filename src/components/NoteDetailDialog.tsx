import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { NoteStats } from '@/components/ResultsPanel'
import type { XhsNote } from '@/shared/types'

interface NoteDetailDialogProps {
  note: XhsNote | null
  onClose: () => void
  onImageClick: (url: string) => void
}

export function NoteDetailDialog({ note, onClose, onImageClick }: NoteDetailDialogProps) {
  return (
    <Dialog.Root open={Boolean(note)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/35" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex max-h-[86vh] w-[min(920px,92vw)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-xl bg-card shadow-soft outline-none">
          {note ? (
            <>
              <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
                <div className="min-w-0">
                  <Dialog.Title className="line-clamp-2 text-base font-bold">{note.title}</Dialog.Title>
                  <Dialog.Description className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                    <img src={note.avatar} className="h-5 w-5 rounded-full" alt="" />
                    {note.author}
                  </Dialog.Description>
                </div>
                <Dialog.Close className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground">
                  <X className="h-4 w-4" />
                </Dialog.Close>
              </div>
              <div className="grid min-h-0 flex-1 grid-cols-[1.08fr_0.92fr] gap-0 overflow-hidden">
                <div className="min-h-0 overflow-y-auto bg-muted p-4">
                  <div className="grid grid-cols-2 gap-3">
                    {note.images.map((image) => (
                      <button
                        key={image}
                        onClick={() => onImageClick(image)}
                        className="overflow-hidden rounded-lg border border-border bg-card"
                      >
                        <img src={image} alt="" className="aspect-[3/4] w-full object-cover transition hover:scale-105" />
                      </button>
                    ))}
                  </div>
                </div>
                <div className="min-h-0 overflow-y-auto p-5">
                  <NoteStats note={note} />
                  <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-foreground">{note.content}</p>
                  <div className="mt-6">
                    <h3 className="text-sm font-bold">评论摘录</h3>
                    <div className="mt-3 space-y-3">
                      {note.commentList.map((comment) => (
                        <div key={`${comment.user}-${comment.text}`} className="rounded-lg bg-card-muted px-3 py-2">
                          <div className="text-xs font-bold text-brand">{comment.user}</div>
                          <div className="mt-1 text-sm text-foreground">{comment.text}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

export function ImageLightbox({ url, onClose }: { url: string | null; onClose: () => void }) {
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
