import { useCallback, useEffect, useRef, useState } from 'react'
import type { WorkLogProps } from '@/types/components'

/** 组合工作台输入、发送中状态和发送后跟随滚动能力。 */
export function useWorkLogComposer(messages: WorkLogProps['messages'], onSend: WorkLogProps['onSend']) {
  const { clearInput, focusTextarea, input, setInput, textareaRef } = useComposerInput()
  const { markShouldFollowNewMessages, messagesEndRef } = useFollowNewMessages(messages)
  const { sending, submit } = useComposerSubmit({
    clearInput,
    focusTextarea,
    input,
    markShouldFollowNewMessages,
    onSend,
  })

  return {
    input,
    messagesEndRef,
    sending,
    setInput,
    submit,
    textareaRef,
  }
}

/** 管理 textarea 的受控输入值和发送后的清空、聚焦行为。 */
function useComposerInput() {
  const [input, setInput] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const clearInput = useCallback(() => {
    setInput('')
  }, [])

  const focusTextarea = useCallback(() => {
    textareaRef.current?.focus()
  }, [])

  return {
    clearInput,
    focusTextarea,
    input,
    setInput,
    textareaRef,
  }
}

/** 只在用户发送后跟随新消息，避免初始加载时强制滚动到底部。 */
function useFollowNewMessages(messages: WorkLogProps['messages']) {
  const [followNewMessages, setFollowNewMessages] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (followNewMessages) {
      // 发送后的 Agent 消息可能异步分批到达，每批到达都滚动到尾部。
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
    }
  }, [followNewMessages, messages])

  const markShouldFollowNewMessages = useCallback(() => {
    setFollowNewMessages(true)
  }, [])

  return {
    markShouldFollowNewMessages,
    messagesEndRef,
  }
}

interface UseComposerSubmitOptions {
  clearInput: () => void
  focusTextarea: () => void
  input: string
  markShouldFollowNewMessages: () => void
  onSend: WorkLogProps['onSend']
}

/** 封装一次发送流程，保证重复发送拦截、清空输入和 finally 聚焦都在同一处维护。 */
function useComposerSubmit({
  clearInput,
  focusTextarea,
  input,
  markShouldFollowNewMessages,
  onSend,
}: UseComposerSubmitOptions) {
  const [sending, setSending] = useState(false)

  const submit = useCallback(async () => {
    const query = input.trim()
    if (!query || sending) return

    // 先清空输入再等待主进程响应，避免慢任务期间用户误以为未提交。
    clearInput()
    setSending(true)
    markShouldFollowNewMessages()
    try {
      await onSend(query)
    } finally {
      setSending(false)
      focusTextarea()
    }
  }, [clearInput, focusTextarea, input, markShouldFollowNewMessages, onSend, sending])

  return {
    sending,
    submit,
  }
}
