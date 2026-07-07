import { Heart } from 'lucide-react'
import type { NoteCardProps } from '@/types/components'
import styles from './style.module.css'

/** 可复用笔记摘要卡片，用于工作台消息和右侧结果面板。 */
export function NoteCard({ note, onClick }: NoteCardProps) {
  return (
    <button
      onClick={onClick}
      className={styles.noteCard}
    >
      <div className={styles.cover}>
        <img src={note.cover} alt={note.title} className={styles.coverImage} />
      </div>
      <div className={styles.body}>
        <p className={styles.title}>{note.title}</p>
        <div className={styles.meta}>
          <div className={styles.author}>
            <img src={note.avatar} className={styles.avatar} alt="" />
            <span className={styles.authorName}>{note.author}</span>
          </div>
          <span className={styles.likes}>
            <Heart className={styles.likesIcon} />
            {note.likes}
          </span>
        </div>
      </div>
    </button>
  )
}
