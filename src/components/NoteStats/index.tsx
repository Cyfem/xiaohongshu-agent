import { Bookmark, Heart, MessageCircle } from 'lucide-react'
import type { NoteStatsProps } from '@/types/components'
import styles from './style.module.css'

/** 统一展示笔记点赞、评论和收藏指标。 */
export function NoteStats({ note }: NoteStatsProps) {
  return (
    <div className={styles.noteStats}>
      <span className={styles.item}>
        <Heart className={styles.likesIcon} /> {note.likes}
      </span>
      <span className={styles.item}>
        <MessageCircle className={styles.commentsIcon} /> {note.comments}
      </span>
      <span className={styles.item}>
        <Bookmark className={styles.savesIcon} /> {note.saves}
      </span>
    </div>
  )
}
