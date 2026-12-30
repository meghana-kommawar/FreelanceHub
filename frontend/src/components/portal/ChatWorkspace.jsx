import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { io } from 'socket.io-client'
import { ArrowLeft, MoreVertical, Search, Trash2 } from 'lucide-react'
import { createChatApi, chatSocketUrl } from '../../services/chatApi.js'
import './ChatInbox.css'

function cleanDisplayTitle(title) {
  return typeof title === 'string'
    ? title.replace(/\*\*|__|\*/g, '').replace(/[#`]/g, '').trim()
    : ''
}

function localDateKey(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function fullDateLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }).format(date)
}

function shortTimeLabel(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('en', { hour: 'numeric', minute: '2-digit' }).format(date)
}

export default function ChatWorkspace({ role }) {
  const api = useMemo(() => createChatApi(role), [role])
  const [searchParams, setSearchParams] = useSearchParams()
  const requestedConversation = searchParams.get('conversation')
  const [conversations, setConversations] = useState([])
  const [conversationId, setConversationId] = useState(requestedConversation || '')
  const [messages, setMessages] = useState([])
  const [text, setText] = useState('')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const [openMenuId, setOpenMenuId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [mobileThreadOpen, setMobileThreadOpen] = useState(Boolean(requestedConversation))
  const endRef = useRef(null)

  const loadMessages = useCallback(async (id) => {
    if (!id) return
    try {
      const { data } = await api.get(`/conversations/${id}/messages`)
      if (data?.success !== true || !Array.isArray(data.messages)) throw new Error('Messages could not be loaded.')
      setMessages(data.messages)
      setError('')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Messages could not be loaded.')
    }
  }, [api])

  useEffect(() => {
    let active = true
    api.get('/conversations').then(({ data }) => {
      if (!active) return
      if (data?.success !== true || !Array.isArray(data.conversations)) throw new Error('Conversations could not be loaded.')
      setConversations(data.conversations)
      if (requestedConversation && data.conversations.some((item) => item._id === requestedConversation)) {
        setConversationId(requestedConversation)
      } else if (!conversationId && data.conversations.length) {
        setConversationId(data.conversations[0]._id)
      }
    }).catch((requestError) => {
      if (active) setError(requestError.response?.data?.message || requestError.message || 'Conversations could not be loaded.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [api, conversationId, requestedConversation])

  useEffect(() => {
    if (!conversationId) return undefined
    setSearchParams({ conversation: conversationId }, { replace: true })
    const frame = window.requestAnimationFrame(() => { void loadMessages(conversationId) })
    const socket = io(chatSocketUrl, { withCredentials: true, auth: { role } })
    socket.on('connect', () => {
      socket.emit('conversation:join', conversationId, (result) => {
        if (result?.success !== true) setError(result?.message || 'Live conversation could not be joined.')
      })
    })
    const handleMessage = (message) => {
      if (message.conversation === conversationId) {
        setMessages((current) => current.some((item) => item._id === message._id) ? current : [...current, message])
        setConversations((current) => current.map((item) => item._id === conversationId
          ? { ...item, latestMessage: message, updatedAt: message.createdAt }
          : item))
      }
    }
    socket.on('message:new', handleMessage)
    const handleDeletedMessage = (message) => {
      if (message.conversation !== conversationId) return
      setMessages((current) => current.map((item) => item._id === message._id ? message : item))
      setConversations((current) => current.map((item) => item._id === conversationId
        ? { ...item, latestMessage: message, updatedAt: message.deletedAt || item.updatedAt }
        : item))
    }
    socket.on('message:deleted', handleDeletedMessage)
    socket.on('connect_error', (socketError) => setError(socketError.message || 'Live messages are unavailable.'))
    return () => {
      window.cancelAnimationFrame(frame)
      socket.off('message:new', handleMessage)
      socket.off('message:deleted', handleDeletedMessage)
      socket.disconnect()
    }
  }, [conversationId, loadMessages, role, setSearchParams])

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  async function sendMessage(event) {
    event.preventDefault()
    if (!text.trim() || !conversationId || sending) return
    setSending(true)
    setError('')
    try {
      const { data } = await api.post(`/conversations/${conversationId}/messages`, { text: text.trim() })
      if (data?.success !== true || !data.message) throw new Error('Message was not sent.')
      setMessages((current) => current.some((item) => item._id === data.message._id) ? current : [...current, data.message])
      setConversations((current) => current.map((item) => item._id === conversationId
        ? { ...item, latestMessage: data.message }
        : item))
      setText('')
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Message was not sent.')
    } finally {
      setSending(false)
    }
  }

  async function deleteMessage(message) {
    if (!window.confirm('Delete for everyone?\n\nThis will remove the message for both participants.')) return
    setDeletingId(message._id)
    setOpenMenuId('')
    setError('')
    try {
      const { data } = await api.delete(`/conversations/${conversationId}/messages/${message._id}`)
      if (data?.success !== true || !data.message) throw new Error('Message could not be deleted.')
      setMessages((current) => current.map((item) => item._id === message._id ? data.message : item))
      setConversations((current) => current.map((item) => item._id === conversationId
        ? { ...item, latestMessage: data.message, updatedAt: data.message.deletedAt || item.updatedAt }
        : item))
    } catch (requestError) {
      setError(requestError.response?.data?.message || requestError.message || 'Message could not be deleted.')
    } finally {
      setDeletingId('')
    }
  }

  const selected = conversations.find((item) => item._id === conversationId)
  const visibleConversations = conversations.filter((item) =>
    `${item.participant?.name || ''} ${item.project?.title || ''}`.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className={`chat-inbox${mobileThreadOpen ? ' is-thread-open' : ''}`}>
      <aside className="chat-inbox__list" aria-label="Conversations">
        <header className="chat-inbox__list-header">
          <h2>Messages</h2>
        </header>
        <label className="chat-inbox__search">
          <Search size={17} aria-hidden="true" />
          <input aria-label="Search conversations" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" />
        </label>
        <div className="chat-inbox__conversation-list">
          {loading ? <p className="chat-inbox__empty">Loading conversations...</p> : visibleConversations.map((item) => (
            <button
              type="button"
              key={item._id}
              className={`chat-inbox__conversation${item._id === conversationId ? ' is-selected' : ''}`}
              onClick={() => {
                setConversationId(item._id)
                setMobileThreadOpen(true)
              }}
            >
              <span className="chat-inbox__avatar" aria-hidden="true">
                {(item.participant?.name || 'FM').split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toUpperCase()}
              </span>
              <span className="chat-inbox__conversation-copy">
                <strong>{item.participant?.name || 'Workspace member'}</strong>
                <span>{cleanDisplayTitle(item.project?.title) || 'Project'}</span>
                <small>{item.latestMessage?.text || 'No messages yet'}</small>
              </span>
              {item.unreadCount > 0 && <span className="chat-inbox__unread">{item.unreadCount > 99 ? '99+' : item.unreadCount}</span>}
            </button>
          ))}
          {!loading && !visibleConversations.length && (
            <p className="chat-inbox__empty">{conversations.length ? 'No conversations match this search.' : 'Start a conversation from a project or profile.'}</p>
          )}
        </div>
      </aside>
      <section className="chat-inbox__thread" aria-label="Conversation messages">
        <header className="chat-inbox__header">
          <button
            type="button"
            className="chat-inbox__back"
            aria-label="Back to conversations"
            onClick={() => {
              setMobileThreadOpen(false)
              setSearchParams({}, { replace: true })
            }}
          >
            <ArrowLeft size={20} />
          </button>
          <div>
            <h2>{selected?.participant?.name || 'Select a conversation'}</h2>
            <p>{cleanDisplayTitle(selected?.project?.title) || 'Choose a conversation'}</p>
          </div>
        </header>
        {error && <p className="chat-inbox__error" role="alert">{error}</p>}
        <div className="chat-inbox__messages">
          {messages.map((message, index) => {
            const previous = messages[index - 1]
            const showDateDivider = !previous || localDateKey(previous.createdAt) !== localDateKey(message.createdAt)
            return (
              <div className="chat-inbox__message-row" key={message._id}>
                {showDateDivider && <div className="chat-inbox__date-divider"><span>{fullDateLabel(message.createdAt)}</span></div>}
                <article className={`chat-inbox__message${message.senderRole === role ? ' is-mine' : ' is-theirs'}${message.deletedAt ? ' is-deleted' : ''}`}>
              {message.senderRole === role && !message.deletedAt && (
                <div className="chat-inbox__message-actions">
                  <button type="button" className="chat-inbox__message-menu-button" aria-label="Message actions" aria-expanded={openMenuId === message._id} onClick={() => setOpenMenuId((current) => current === message._id ? '' : message._id)} disabled={deletingId === message._id}>
                    <MoreVertical size={16} />
                  </button>
                  {openMenuId === message._id && (
                    <div className="chat-inbox__message-menu">
                      <button type="button" onClick={() => void deleteMessage(message)} disabled={deletingId === message._id}>
                        <Trash2 size={15} /> Delete for everyone
                      </button>
                    </div>
                  )}
                </div>
              )}
                  <p>{message.text}</p>
                  <time>{shortTimeLabel(message.createdAt)}</time>
                </article>
              </div>
            )
          })}
          {!messages.length && conversationId && <p className="chat-inbox__empty">No messages yet. Send the first message.</p>}
          <span ref={endRef} />
        </div>
        <form className="chat-inbox__composer" onSubmit={sendMessage}>
          <textarea value={text} onChange={(event) => setText(event.target.value)} maxLength={2000} placeholder="Write a message..." disabled={!conversationId} required />
          <button type="submit" disabled={!conversationId || sending || !text.trim()}>{sending ? 'Sending...' : 'Send'}</button>
        </form>
      </section>
    </div>
  )
}
