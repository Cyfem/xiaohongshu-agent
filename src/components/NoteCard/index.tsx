import { Heart } from 'lucide-react'
import type { NoteCardProps } from '@/types/components'

export function NoteCard({ note, onClick }: NoteCardProps) {
  return (
    <button
      onClick={onClick}
      className="group flex min-h-0 flex-col overflow-hidden rounded-xl border border-border bg-card text-left transition hover:shadow-md"
    >
      <div className="overflow-hidden bg-muted">
        <img src={note.cover} alt={note.title} className="w-full object-cover transition group-hover:scale-105" />
      </div>
      <div className="space-y-2 p-2.5">
        <p className="line-clamp-2 text-xs font-medium leading-snug">{note.title}</p>
        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <div className="flex min-w-0 items-center gap-1">
            <img src={note.avatar} className="h-4 w-4 shrink-0 rounded-full" alt="" />
            <span className="truncate">{note.author}</span>
          </div>
          <span className="flex shrink-0 items-center gap-0.5">
            <Heart className="h-3 w-3" />
            {note.likes}
          </span>
        </div>
      </div>
    </button>
  )
}
