import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import clsx from 'clsx'
import { AlertTriangle, Bot, CheckCircle2, ImageIcon, Loader2, User } from 'lucide-react'
import { NoteCard } from '@/components/NoteCard'
import { LoginQrCard } from '../LoginQrCard'
import type { TaskEvent, XhsNote } from '@/types/xhs-agent'
import styles from './style.module.css'

interface MessageBubbleProps {
  message: TaskEvent
  onImageClick: (url: string) => void
  onNoteClick: (note: XhsNote) => void
}

/** 按消息角色和载荷类型渲染用户、Agent、系统提示和登录二维码。 */
export function MessageBubble({ message, onImageClick, onNoteClick }: MessageBubbleProps) {
  const isUser = message.role === 'user'
  const isSystem = message.role === 'system'

  if (isSystem) {
    const isWarning = message.status === 'warning'
    // 系统消息使用横条样式，避免混入用户/Agent 对话气泡的头像结构。
    return (
      <div
        className={clsx(
          styles.systemMessage,
          isWarning && styles.warning,
        )}
      >
        {message.status === 'running' || message.status === 'retrying' ? (
          <Loader2
            className={clsx(
              styles.systemIcon,
              styles.brandIcon,
              styles.spinning,
            )}
          />
        ) : isWarning ? (
          <AlertTriangle
            className={clsx(
              styles.systemIcon,
              styles.warningIcon,
            )}
          />
        ) : message.status === 'done' ? (
          <CheckCircle2 className={clsx(styles.systemIcon, styles.doneIcon)} />
        ) : (
          <ImageIcon className={clsx(styles.systemIcon, styles.accentIcon)} />
        )}
        <span className={styles.systemText}>{message.text}</span>
        <span className={styles.systemTime}>{message.timestamp}</span>
      </div>
    )
  }

  return (
    <div className={clsx(styles.messageBubble, isUser && styles.userBubble)}>
      <div
        className={clsx(
          styles.avatar,
          isUser ? styles.userAvatar : styles.agentAvatar,
        )}
      >
        {isUser ? <User className={styles.avatarIcon} /> : <Bot className={styles.avatarIcon} />}
      </div>
      <div className={clsx(styles.content, isUser && styles.userContent)}>
        {message.text && (
          <div
            className={clsx(
              styles.text,
              isUser ? styles.userText : styles.agentText,
            )}
          >
            {message.text}
          </div>
        )}
        {message.markdown && (
          <div className={styles.markdown}>
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.markdown}</ReactMarkdown>
          </div>
        )}
        {message.html && (
          // html 来自主进程受控事件，目前只用于本地生成的展示片段。
          <div className={styles.htmlContent} dangerouslySetInnerHTML={{ __html: message.html }} />
        )}
        {message.images?.length ? (
          <div className={styles.images}>
            {message.images.map((image) => (
              <button
                key={image.url}
                onClick={() => onImageClick(image.url)}
                className={styles.imageButton}
              >
                <img
                  src={image.url}
                  alt={image.alt ?? ''}
                  className={styles.image}
                />
              </button>
            ))}
          </div>
        ) : null}
        {message.notes?.length ? (
          <div className={styles.notes}>
            {message.notes.map((note) => (
              <NoteCard key={note.id} note={note} onClick={() => onNoteClick(note)} />
            ))}
          </div>
        ) : null}
        {message.xhsLoginQr ? <LoginQrCard qrCode={message.xhsLoginQr} /> : null}
        <div className={styles.timestamp}>{message.timestamp}</div>
      </div>
    </div>
  )
}
