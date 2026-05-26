import { useEffect, useRef, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AlertTriangle, Bot, CheckCircle2, Clock3, ImageIcon, Loader2, QrCode, Send, ShieldCheck, User } from 'lucide-react'
import { NoteCard } from '@/components/ResultsPanel'
import type { TaskEvent, XhsLoginQrCode, XhsNote } from '@/shared/types'

interface WorkLogProps {
  messages: TaskEvent[]
  running: boolean
  onImageClick: (url: string) => void
  onNoteClick: (note: XhsNote) => void
  onSend: (query: string) => Promise<void>
}

export function WorkLog({ messages, running, onImageClick, onNoteClick, onSend }: WorkLogProps) {
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [followNewMessages, setFollowNewMessages] = useState(false)
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (followNewMessages) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [followNewMessages, messages])

  async function submit() {
    const query = input.trim()
    if (!query || sending) return

    setInput('')
    setSending(true)
    setFollowNewMessages(true)
    try {
      await onSend(query)
    } finally {
      setSending(false)
      textareaRef.current?.focus()
    }
  }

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

function MessageBubble({
  message,
  onImageClick,
  onNoteClick,
}: {
  message: TaskEvent
  onImageClick: (url: string) => void
  onNoteClick: (note: XhsNote) => void
}) {
  const isUser = message.role === 'user'
  const isSystem = message.role === 'system'

  if (isSystem) {
    const isWarning = message.status === 'warning'
    return (
      <div
        className={`flex items-center gap-2 rounded-lg border border-dashed px-4 py-2 text-xs ${
          isWarning
            ? 'border-[#f1c36d] bg-[#fff7e6] text-[#8a5a00]'
            : 'border-border bg-card/70 text-muted-foreground'
        }`}
      >
        {message.status === 'running' || message.status === 'retrying' ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin text-brand" />
        ) : isWarning ? (
          <AlertTriangle className="h-3.5 w-3.5 text-[#ad7a00]" />
        ) : message.status === 'done' ? (
          <CheckCircle2 className="h-3.5 w-3.5 text-[#148052]" />
        ) : (
          <ImageIcon className="h-3.5 w-3.5 text-accent" />
        )}
        <span className="min-w-0 flex-1">{message.text}</span>
        <span className="shrink-0">{message.timestamp}</span>
      </div>
    )
  }

  return (
    <div className={`flex gap-3 ${isUser ? 'flex-row-reverse' : ''}`}>
      <div
        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
          isUser ? 'bg-muted text-foreground' : 'bg-brand text-brand-foreground'
        }`}
      >
        {isUser ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
      </div>
      <div className={`min-w-0 flex-1 space-y-2 ${isUser ? 'flex flex-col items-end' : ''}`}>
        {message.text && (
          <div
            className={`inline-block max-w-full whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
              isUser ? 'bg-brand text-brand-foreground' : 'bg-muted'
            }`}
          >
            {message.text}
          </div>
        )}
        {message.markdown && (
          <div className="prose-chat rounded-2xl bg-muted px-4 py-3 text-sm leading-relaxed">
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.markdown}</ReactMarkdown>
          </div>
        )}
        {message.html && (
          <div className="overflow-hidden rounded-2xl" dangerouslySetInnerHTML={{ __html: message.html }} />
        )}
        {message.images?.length ? (
          <div className="flex flex-wrap gap-2">
            {message.images.map((image) => (
              <button
                key={image.url}
                onClick={() => onImageClick(image.url)}
                className="group overflow-hidden rounded-lg border border-border bg-muted transition hover:ring-2 hover:ring-brand/50"
                style={{ width: 138, height: 178 }}
              >
                <img
                  src={image.url}
                  alt={image.alt ?? ''}
                  className="h-full w-full object-cover transition group-hover:scale-105"
                />
              </button>
            ))}
          </div>
        ) : null}
        {message.notes?.length ? (
          <div className="grid max-w-md grid-cols-2 gap-3">
            {message.notes.map((note) => (
              <NoteCard key={note.id} note={note} onClick={() => onNoteClick(note)} />
            ))}
          </div>
        ) : null}
        {message.xhsLoginQr ? <LoginQrCard qrCode={message.xhsLoginQr} /> : null}
        <div className="text-[10px] text-muted-foreground">{message.timestamp}</div>
      </div>
    </div>
  )
}

function LoginQrCard({ qrCode }: { qrCode: XhsLoginQrCode }) {
  const statuses = {
    waiting: { label: '等待扫码', className: 'bg-brand-soft text-brand' },
    scanned: { label: '已扫码，请确认', className: 'bg-[#eaf4ff] text-[#2665b5]' },
    confirmed: { label: '登录成功', className: 'bg-[#e8f7f1] text-[#148052]' },
    expired: { label: '二维码已失效', className: 'bg-muted text-muted-foreground' },
  } as const
  const currentStatus = statuses[qrCode.status]

  return (
    <div className="w-[292px] overflow-hidden rounded-xl border border-border bg-card shadow-sm">
      <div className="flex items-start gap-3 border-b border-border px-4 py-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-soft text-brand">
          <QrCode className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold">{qrCode.title ?? '扫码登录小红书'}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-muted-foreground">
            {qrCode.description ?? '使用小红书 App 扫描二维码'}
          </p>
        </div>
      </div>
      <div className="flex flex-col items-center px-4 pb-4 pt-4">
        <div className="rounded-lg border border-border bg-white p-2">
          <img src={qrCode.imageSrc} alt="小红书登录二维码" className="h-[164px] w-[164px] object-contain" />
        </div>
        <div className="mt-3 flex items-center gap-2 text-xs">
          <span className={`rounded-full px-2.5 py-1 font-medium ${currentStatus.className}`}>{currentStatus.label}</span>
          {qrCode.expiresInSeconds ? (
            <span className="flex items-center gap-1 text-muted-foreground">
              <Clock3 className="h-3 w-3" />
              {qrCode.expiresInSeconds} 秒有效
            </span>
          ) : null}
        </div>
        <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-muted px-3 py-2 text-[11px] leading-relaxed text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          二维码由当前小红书登录流程生成，请只在本机完成授权。
        </p>
      </div>
    </div>
  )
}
