import * as ScrollArea from '@radix-ui/react-scroll-area'
import * as Tabs from '@radix-ui/react-tabs'
import { Bookmark, ImageIcon } from 'lucide-react'
import { NoteCard } from '@/components/NoteCard'
import { EmptyState } from './components/EmptyState'
import { TabTrigger } from './components/TabTrigger'
import type { ResultsPanelProps } from '@/types/components'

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
