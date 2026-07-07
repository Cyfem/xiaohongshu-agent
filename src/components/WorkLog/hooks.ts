import { useCallback, useEffect, useRef, useState } from 'react'
import type { WorkLogProps } from '@/types/components'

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

function useFollowNewMessages(messages: WorkLogProps['messages']) {
  const [followNewMessages, setFollowNewMessages] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (followNewMessages) {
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
