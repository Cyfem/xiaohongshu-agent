import * as Dialog from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { NoteStats } from '@/components/NoteStats'
import type { NoteDetailDialogProps } from '@/types/components'
import styles from './style.module.css'

/** 展示单篇精选笔记的正文、图片和评论摘录。 */
export function NoteDetailDialog({ note, onClose, onImageClick }: NoteDetailDialogProps) {
  return (
    <Dialog.Root open={Boolean(note)} onOpenChange={(open) => !open && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className={styles.overlay} />
        <Dialog.Content className={styles.content}>
          {note ? (
            <>
              <div className={styles.header}>
                <div className={styles.titleWrap}>
                  <Dialog.Title className={styles.title}>{note.title}</Dialog.Title>
                  <Dialog.Description className={styles.author}>
                    <img src={note.avatar} className={styles.avatar} alt="" />
                    {note.author}
                  </Dialog.Description>
                </div>
                <Dialog.Close className={styles.closeButton}>
                  <X className={styles.closeIcon} />
                </Dialog.Close>
              </div>
              <div className={styles.body}>
                <div className={styles.galleryPane}>
                  <div className={styles.gallery}>
                    {/* 图片点击只打开预览浮层，弹窗本身继续保持打开状态。 */}
                    {note.images.map((image) => (
                      <button
                        key={image}
                        onClick={() => onImageClick(image)}
                        className={styles.imageButton}
                      >
                        <img src={image} alt="" className={styles.image} />
                      </button>
                    ))}
                  </div>
                </div>
                <div className={styles.detailPane}>
                  <NoteStats note={note} />
                  <p className={styles.noteContent}>{note.content}</p>
                  <div className={styles.comments}>
                    <h3 className={styles.commentsTitle}>评论摘录</h3>
                    <div className={styles.commentList}>
                      {note.commentList.map((comment) => (
                        <div key={`${comment.user}-${comment.text}`} className={styles.comment}>
                          <div className={styles.commentUser}>{comment.user}</div>
                          <div className={styles.commentText}>{comment.text}</div>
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
