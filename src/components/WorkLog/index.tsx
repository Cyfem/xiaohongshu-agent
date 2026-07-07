import clsx from 'clsx'
import { Loader2, Send } from 'lucide-react'
import { MessageBubble } from './components/MessageBubble'
import { useWorkLogComposer } from './hooks'
import type { WorkLogProps } from '@/types/components'
import styles from './style.module.css'

/** 展示工作台消息时间线和任务输入框，发送流程由本地 composer hook 管理。 */
export function WorkLog({ messages, running, onImageClick, onNoteClick, onSend }: WorkLogProps) {
  const { input, messagesEndRef, sending, setInput, submit, textareaRef } = useWorkLogComposer(messages, onSend)

  return (
    <div className={styles.workLog}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>工作台</h1>
          <p className={styles.subtitle}>小红书内容分析 · Doubao Seed Pro 2.0</p>
        </div>
        <div className={styles.status}>
          <span
            className={clsx(styles.statusDot, running && styles.running)}
          />
          {running ? '运行中' : '等待任务'}
        </div>
      </header>

      <div className={styles.messages}>
        <div className={styles.messageList}>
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

      <div className={styles.composerShell}>
        <div className={styles.composerInner}>
          <div className={styles.composerBox}>
            <textarea
              ref={textareaRef}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  // Enter 发送、Shift + Enter 换行，保持聊天输入的常见交互。
                  void submit()
                }
              }}
              placeholder="描述你的分析需求，例如：分析最近一个月「city walk」话题的热门趋势..."
              rows={3}
              className={styles.textarea}
            />
            <button
              className={styles.sendButton}
              disabled={sending || !input.trim()}
              onClick={() => void submit()}
              aria-label="发送分析需求"
            >
              {sending ? (
                <Loader2 className={clsx(styles.sendIcon, styles.spinning)} />
              ) : (
                <Send className={styles.sendIcon} />
              )}
            </button>
          </div>
          <p className={styles.composerTip}>按 Enter 发送 · Shift + Enter 换行</p>
        </div>
      </div>
    </div>
  )
}
