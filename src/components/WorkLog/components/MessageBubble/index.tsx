import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { AlertTriangle, Bot, CheckCircle2, ImageIcon, Loader2, User } from 'lucide-react'
import { NoteCard } from '@/components/NoteCard'
import { LoginQrCard } from '../LoginQrCard'
import type { TaskEvent, XhsNote } from '@/types/xhs-agent'

interface MessageBubbleProps {
  message: TaskEvent
  onImageClick: (url: string) => void
  onNoteClick: (note: XhsNote) => void
}

export function MessageBubble({ message, onImageClick, onNoteClick }: MessageBubbleProps) {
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
