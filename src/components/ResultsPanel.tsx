import * as ScrollArea from '@radix-ui/react-scroll-area'
import * as Tabs from '@radix-ui/react-tabs'
import { Bookmark, Heart, ImageIcon, MessageCircle } from 'lucide-react'
import type { WorkImage, XhsNote } from '@/shared/types'

interface ResultsPanelProps {
  notes: XhsNote[]
  images: WorkImage[]
  onNoteClick: (note: XhsNote) => void
  onImageClick: (url: string) => void
}

export function ResultsPanel({ notes, images, onNoteClick, onImageClick }: ResultsPanelProps) {
  return (
    <aside className="flex h-full w-[420px] shrink-0 flex-col border-l border-border bg-sidebar">
      <header className="flex h-14 items-center justify-between border-b border-border px-4">
        <div>
          <h2 className="text-sm font-bold">搜集结果</h2>
          <p className="text-xs text-muted-foreground">共 {notes.length} 篇笔记</p>
        </div>
      </header>
      <Tabs.Root defaultValue="notes" className="flex min-h-0 flex-1 flex-col">
        <Tabs.List className="mx-4 mt-3 grid grid-cols-2 rounded-xl bg-muted p-1">
          <TabTrigger value="notes">笔记</TabTrigger>
          <TabTrigger value="images">图片</TabTrigger>
        </Tabs.List>

        <Tabs.Content value="notes" className="mt-3 min-h-0 flex-1">
          <ScrollArea.Root className="h-full overflow-hidden">
            <ScrollArea.Viewport className="h-full w-full">
              {notes.length ? (
                <div className="grid grid-cols-2 gap-3 px-4 pb-6">
                  {notes.map((note) => (
                    <NoteCard key={note.id} note={note} onClick={() => onNoteClick(note)} />
                  ))}
                </div>
              ) : (
                <EmptyState icon={<Bookmark className="h-5 w-5" />} text="发送分析需求后，采集到的笔记会出现在这里。" />
              )}
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar className="w-2 bg-transparent p-0.5" orientation="vertical">
              <ScrollArea.Thumb className="rounded-full bg-border" />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </Tabs.Content>

        <Tabs.Content value="images" className="mt-3 min-h-0 flex-1">
          <ScrollArea.Root className="h-full overflow-hidden">
            <ScrollArea.Viewport className="h-full w-full">
              {images.length ? (
                <div className="grid grid-cols-2 gap-2 px-4 pb-6">
                  {images.map((image) => (
                    <button
                      key={image.id}
                      onClick={() => onImageClick(image.url)}
                      className="overflow-hidden rounded-lg border border-border bg-muted transition hover:ring-2 hover:ring-brand/50"
                    >
                      <img src={image.url} className="aspect-[4/5] w-full object-cover transition hover:scale-105" alt={image.alt ?? ''} />
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState icon={<ImageIcon className="h-5 w-5" />} text="封面图和正文图片会在任务运行时同步收集。" />
              )}
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar className="w-2 bg-transparent p-0.5" orientation="vertical">
              <ScrollArea.Thumb className="rounded-full bg-border" />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </Tabs.Content>
      </Tabs.Root>
    </aside>
  )
}

export function NoteCard({ note, onClick }: { note: XhsNote; onClick: () => void }) {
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

export function NoteStats({ note }: { note: XhsNote }) {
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

function TabTrigger({ value, children }: { value: string; children: React.ReactNode }) {
  return (
    <Tabs.Trigger
      value={value}
      className="rounded-lg px-3 py-1.5 text-xs font-medium text-muted-foreground outline-none transition data-[state=active]:bg-card data-[state=active]:text-brand data-[state=active]:shadow-sm"
    >
      {children}
    </Tabs.Trigger>
  )
}

function EmptyState({ icon, text }: { icon: React.ReactNode; text: string }) {
  return (
    <div className="mx-4 flex min-h-60 flex-col items-center justify-center rounded-lg border border-dashed border-border bg-card/60 px-6 text-center text-sm text-muted-foreground">
      <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-brand-soft text-brand">{icon}</div>
      {text}
    </div>
  )
}
