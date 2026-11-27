import React, { useState, useEffect, useRef } from 'react'
import { aiApi } from '../services/api'
import { IconSparkles, IconSend, IconBot, IconUser, IconRefresh, IconFile, IconCheckCircle, IconAlertCircle, IconTrash } from '../components/Icons'
import { MarkdownView } from '../components/MarkdownView'

const INITIAL_GREETING = {
  id: 1,
  sender: 'assistant',
  text: 'Hello! I am your CloudVault AI Assistant. I can search, summarize, and answer questions across all your tenant documents stored in S3 using semantic vector search (RAG). How can I assist you today?',
  sources: [],
}

export const AiAssistantPage = () => {
  const [status, setStatus] = useState(null)
  const [messages, setMessages] = useState([INITIAL_GREETING])
  const [inputQuery, setInputQuery] = useState('')
  const [isAsking, setIsAsking] = useState(false)
  const [isLoadingStatus, setIsLoadingStatus] = useState(true)
  const messagesScrollRef = useRef(null)
  const textareaRef = useRef(null)

  const loadStatus = async () => {
    setIsLoadingStatus(true)
    try {
      const res = await aiApi.status()
      if (res?.data?.data) {
        setStatus(res.data.data)
      }
    } catch (err) {
      console.error('Failed to load AI status:', err)
    } finally {
      setIsLoadingStatus(false)
    }
  }

  useEffect(() => {
    loadStatus()
  }, [])

  // Auto-scroll strictly inside the conversation area
  const scrollToBottom = (behavior = 'smooth') => {
    if (messagesScrollRef.current) {
      messagesScrollRef.current.scrollTo({
        top: messagesScrollRef.current.scrollHeight,
        behavior,
      })
    }
  }

  // Initial mount: instant scroll to show latest message without jumping page
  useEffect(() => {
    scrollToBottom('auto')
  }, [])

  // On new message or while asking: smooth scroll to latest message
  useEffect(() => {
    scrollToBottom('smooth')
  }, [messages, isAsking])

  const handleClearChat = () => {
    setMessages([INITIAL_GREETING])
    setInputQuery('')
  }

  const handleSendMessage = async (e) => {
    if (e) e.preventDefault()
    if (!inputQuery.trim() || isAsking) return

    const query = inputQuery.trim()
    const userMsg = { id: Date.now(), sender: 'user', text: query }
    setMessages((prev) => [...prev, userMsg])
    setInputQuery('')
    setIsAsking(true)

    // Reset textarea height after sending
    if (textareaRef.current) {
      textareaRef.current.style.height = '44px'
    }

    try {
      const res = await aiApi.chat({
        message: query,
        question: query,
        query: query,
      })
      const data = res?.data?.data || {}
      const answer = data.answer || data.response || 'No specific answer could be extracted from your indexed documents.'
      const sources = data.sources || data.matchedDocuments || []

      const botMsg = {
        id: Date.now() + 1,
        sender: 'assistant',
        text: answer,
        sources: sources,
      }
      setMessages((prev) => [...prev, botMsg])
    } catch (err) {
      console.error('AI chat failed:', err)
      const errorMsg = err.response?.data?.message || 'Failed to query documents. Ensure files are indexed in the storage engine.'
      setMessages((prev) => [
        ...prev,
        {
          id: Date.now() + 1,
          sender: 'assistant',
          text: errorMsg,
          isError: true,
        },
      ])
    } finally {
      setIsAsking(false)
    }
  }

  const handleTextareaChange = (e) => {
    setInputQuery(e.target.value)
    // Auto-expand textarea up to max 120px
    const target = e.target
    target.style.height = '44px'
    const newHeight = Math.min(Math.max(target.scrollHeight, 44), 120)
    target.style.height = `${newHeight}px`
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      handleSendMessage(e)
    }
  }

  return (
    <div className="ai-chat-page-root">
      {/* Chat Page Header */}
      <div className="chat-page-header">
        <div className="chat-page-title-group">
          <div className="chat-title-badge-row">
            <h1 className="chat-page-title">AI Document Assistant</h1>
            <span className={`badge ${status?.pgvectorOperational !== false ? 'badge-active' : 'badge-inactive'}`}>
              {status?.pgvectorOperational !== false ? 'PGVECTOR ONLINE' : 'PGVECTOR OFFLINE'}
            </span>
          </div>
          <p className="chat-page-subtitle">RAG-powered conversational engine across all tenant documents</p>
        </div>
        <div className="chat-page-actions">
          {messages.length > 1 && (
            <button
              onClick={handleClearChat}
              className="btn btn-secondary btn-sm"
              title="Clear conversation history"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <IconTrash size={14} />
              <span>Clear Chat</span>
            </button>
          )}
          <button
            onClick={loadStatus}
            className="btn btn-secondary btn-sm"
            title="Refresh Engine Status"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <IconRefresh size={14} />
            <span>Refresh Status</span>
          </button>
        </div>
      </div>

      {/* AI Vector Index Status Banner */}
      <div className="chat-status-bar">
        <div className="chat-status-info">
          <div className="chat-status-icon">
            <IconSparkles size={16} />
          </div>
          <div className="chat-status-text">
            <div className="chat-status-title">
              {status?.vectorDatabase || 'PostgreSQL PGVector'} • {status?.storageType || 'native vector(3072)'}
            </div>
            <div className="chat-status-subtitle">
              {status?.provider || 'Google Gemini'} • Chat: <strong>{status?.chatModel || 'gemini-3.1-flash-lite'}</strong> • Embed: {status?.embeddingModel || 'gemini-embedding-001'} ({status?.vectorDimension || 3072}d)
            </div>
          </div>
        </div>
        <div className="chat-status-metrics">
          <div className="chat-metric-item">
            <span className="chat-metric-label">Search: </span>
            <span className="chat-metric-value">{status?.searchMethod || 'PostgreSQL cosine distance (<=>)'}</span>
          </div>
          <div className="chat-metric-item">
            <span className="chat-metric-label">Indexed Documents: </span>
            <span className="chat-metric-value">{status?.indexedDocumentsCount ?? status?.totalIndexed ?? 0}</span>
          </div>
          <div className="chat-metric-item">
            <span className="chat-metric-label">Vector Dimension: </span>
            <span className="chat-metric-value">{status?.vectorDimension || 3072}</span>
          </div>
        </div>
      </div>

      {/* Main Chat Card: Flex Column filling remaining vertical space */}
      <div className="chat-main-card">
        {/* Scrollable Conversation Area */}
        <div className="chat-messages-scroll-area" ref={messagesScrollRef}>
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`chat-message-row ${msg.sender === 'user' ? 'user' : 'assistant'}`}
            >
              {msg.sender === 'assistant' && (
                <div className="chat-avatar-assistant">
                  <IconBot size={18} />
                </div>
              )}

              <div className={`chat-bubble ${msg.sender === 'user' ? 'user' : msg.isError ? 'error' : 'assistant'}`}>
                {msg.sender === 'user' ? (
                  <div style={{ overflowWrap: 'anywhere', wordBreak: 'break-word', whiteSpace: 'pre-wrap' }}>{msg.text}</div>
                ) : (
                  <MarkdownView content={msg.text} />
                )}

                {/* Sources / References if returned (deduplicated by document) */}
                {(() => {
                  if (!msg.sources || msg.sources.length === 0) return null
                  const uniqueMap = new Map()
                  msg.sources.forEach((src) => {
                    const name = src.filename || src.name || (typeof src === 'string' ? src : null)
                    if (name && !uniqueMap.has(name)) {
                      uniqueMap.set(name, src)
                    }
                  })
                  const uniqueList = Array.from(uniqueMap.values())
                  if (uniqueList.length === 0) return null

                  return (
                    <div style={{ marginTop: '12px', paddingTop: '8px', borderTop: '1px solid var(--border-color)', fontSize: '11px', color: 'var(--text-secondary)' }}>
                      <span style={{ fontWeight: 600, display: 'block', marginBottom: '4px' }}>Document Sources:</span>
                      {uniqueList.map((src, idx) => (
                        <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', marginTop: '3px' }}>
                          <IconFile size={12} style={{ color: 'var(--accent-text)', flexShrink: 0 }} />
                          <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>{src.filename || src.name || src}</span>
                          {src.page && <span>(Page {src.page})</span>}
                        </div>
                      ))}
                    </div>
                  )
                })()}
              </div>

              {msg.sender === 'user' && (
                <div className="chat-avatar-user">
                  <IconUser size={16} />
                </div>
              )}
            </div>
          ))}

          {isAsking && (
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
              <div className="chat-avatar-assistant">
                <IconBot size={18} />
              </div>
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', padding: '10px 16px', borderRadius: '10px', fontSize: '13px', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></div>
                <span>Scanning vectors and generating answer...</span>
              </div>
            </div>
          )}
        </div>

        {/* Permanently Visible Fixed Composer (Writing Pad + Ask Button) */}
        <form onSubmit={handleSendMessage} className="chat-composer-container">
          <div className="chat-composer-input-wrapper">
            <textarea
              ref={textareaRef}
              rows={1}
              placeholder="Ask a question about your uploaded documents... (Press Enter to ask, Shift+Enter for new line)"
              value={inputQuery}
              onChange={handleTextareaChange}
              onKeyDown={handleKeyDown}
              disabled={isAsking}
              className="chat-composer-textarea"
            />
          </div>
          <button
            type="submit"
            disabled={!inputQuery.trim() || isAsking}
            className="btn btn-primary chat-composer-btn"
          >
            <IconSend size={15} />
            <span>Ask</span>
          </button>
        </form>
      </div>
    </div>
  )
}
