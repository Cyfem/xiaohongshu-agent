import { Loader2, Send } from 'lucide-react'
import { MessageBubble } from './components/MessageBubble'
import { useWorkLogComposer } from './hooks'
import type { WorkLogProps } from '@/types/components'

export function WorkLog({ messages, running, onImageClick, onNoteClick, onSend }: WorkLogProps) {
  const { input, messagesEndRef, sending, setInput, submit, textareaRef } = useWorkLogComposer(messages, onSend)

  return (
    <div className="flex h-full min-w-0 flex-col bg-background">
      <header className="flex h-14 items-center justify-between border-b border-border bg-card/70 px-6">
        <div>
          <h1 className="text-sm font-bold">工作台</h1>
          <p className="text-xs text-muted-foreground">小红书内容分析 · Doubao Seed Pro 2.0</p>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-xs font-medium text-brand">
          <span className={`h-1.5 w-1.5 rounded-full bg-brand ${running ? 'animate-pulse' : ''}`} />
          {running ? '运行中' : '等待任务'}
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-6 py-6">
        <div className="mx-auto max-w-3xl space-y-6">
          {messages.map((message, index) => (
            <MessageBubble
              key={`${message.taskId}-${index}`}
              message={message}
              onImageClick={onImageClick}
              onNoteClick={onNoteClick}
            />
          ))}
          <div ref={messagesEndRef} />
        </div>
      </div>

      <div className="border-t border-border bg-card px-6 py-4">
        <div className="mx-auto max-w-3xl">
          <div className="relative rounded-2xl border border-border bg-background shadow-sm focus-within:ring-2 focus-within:ring-brand/35">
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void submit()
                }
              }}
              placeholder="描述你的分析需求，例如：分析最近一个月「city walk」话题的热门趋势..."
              rows={3}
              className="block w-full resize-none rounded-2xl border-0 bg-transparent px-4 py-3 pr-14 text-sm leading-relaxed outline-none"
            />
            <button
              className="absolute bottom-2 right-2 inline-flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-brand-foreground transition hover:bg-[#d92f60] disabled:opacity-50"
              disabled={sending || !input.trim()}
              onClick={() => void submit()}
              aria-label="发送分析需求"
            >
              {sending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            </button>
          </div>
          <p className="mt-2 text-center text-xs text-muted-foreground">按 Enter 发送 · Shift + Enter 换行</p>
        </div>
      </div>
    </div>
  )
}
