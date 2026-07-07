import * as ScrollArea from '@radix-ui/react-scroll-area'
import * as Tabs from '@radix-ui/react-tabs'
import { Bookmark, ImageIcon } from 'lucide-react'
import { NoteCard } from '@/components/NoteCard'
import { EmptyState } from './components/EmptyState'
import { TabTrigger } from './components/TabTrigger'
import type { ResultsPanelProps } from '@/types/components'
import styles from './style.module.css'

/** 展示 Agent 选中的笔记和图片结果，点击后交由页面级弹窗处理详情或预览。 */
export function ResultsPanel({ notes, images, onNoteClick, onImageClick }: ResultsPanelProps) {
  return (
    <aside className={styles.resultsPanel}>
      <header className={styles.header}>
        <div>
          <h2 className={styles.title}>搜集结果</h2>
          <p className={styles.subtitle}>共 {notes.length} 篇笔记</p>
        </div>
      </header>
      <Tabs.Root defaultValue="notes" className={styles.tabs}>
        <Tabs.List className={styles.tabsList}>
          <TabTrigger value="notes">笔记</TabTrigger>
          <TabTrigger value="images">图片</TabTrigger>
        </Tabs.List>

        <Tabs.Content value="notes" className={styles.tabsContent}>
          <ScrollArea.Root className={styles.scrollRoot}>
            <ScrollArea.Viewport className={styles.scrollViewport}>
              {notes.length ? (
                <div className={styles.notesGrid}>
                  {notes.map((note) => (
                    <NoteCard key={note.id} note={note} onClick={() => onNoteClick(note)} />
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<Bookmark className={styles.emptyIcon} />}
                  text="发送分析需求后，采集到的笔记会出现在这里。"
                />
              )}
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar className={styles.scrollbar} orientation="vertical">
              <ScrollArea.Thumb className={styles.scrollThumb} />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </Tabs.Content>

        <Tabs.Content value="images" className={styles.tabsContent}>
          <ScrollArea.Root className={styles.scrollRoot}>
            <ScrollArea.Viewport className={styles.scrollViewport}>
              {images.length ? (
                <div className={styles.imagesGrid}>
                  {images.map((image) => (
                    <button
                      key={image.id}
                      onClick={() => onImageClick(image.url)}
                      className={styles.imageButton}
                    >
                      <img src={image.url} className={styles.image} alt={image.alt ?? ''} />
                    </button>
                  ))}
                </div>
              ) : (
                <EmptyState
                  icon={<ImageIcon className={styles.emptyIcon} />}
                  text="封面图和正文图片会在任务运行时同步收集。"
                />
              )}
            </ScrollArea.Viewport>
            <ScrollArea.Scrollbar className={styles.scrollbar} orientation="vertical">
              <ScrollArea.Thumb className={styles.scrollThumb} />
            </ScrollArea.Scrollbar>
          </ScrollArea.Root>
        </Tabs.Content>
      </Tabs.Root>
    </aside>
  )
}
