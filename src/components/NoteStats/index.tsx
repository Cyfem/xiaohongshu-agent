import { Bookmark, Heart, MessageCircle } from 'lucide-react'
import type { NoteStatsProps } from '@/types/components'

export function NoteStats({ note }: NoteStatsProps) {
  return (
    <div className="flex flex-wrap gap-4 text-sm text-muted-foreground">
      <span className="flex items-center gap-1">
        <Heart className="h-4 w-4 text-brand" /> {note.likes}
      </span>
      <span className="flex items-center gap-1">
        <MessageCircle className="h-4 w-4 text-accent" /> {note.comments}
      </span>
      <span className="flex items-center gap-1">
        <Bookmark className="h-4 w-4 text-[#ad7a00]" /> {note.saves}
      </span>
    </div>
  )
}
