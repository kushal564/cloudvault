import React, { useState, useEffect, useRef } from 'react'
import { aiApi } from '../lib/api'
import {
  Sparkles,
  Send,
  FileText,
  AlertCircle,
  Plus,
  MessageSquare,
  Bot,
  User,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react'

export const AiAssistantPage: React.FC = () => {
  const [status, setStatus] = useState<any>(null)
  const [sessions, setSessions] = useState<any[]>([])
  const [currentSessionId, setCurrentSessionId] = useState<string | undefined>(undefined)
  const [messages, setMessages] = useState<any[]>([])
  const [inputQuery, setInputQuery] = useState('')
  const [isSending, setIsSending] = useState(false)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }

  useEffect(() => {
    loadStatusAndSessions()
  }, [])

  useEffect(() => {
    scrollToBottom()
  }, [messages])

  const loadStatusAndSessions = async () => {
    try {
      const [statusRes, sessionsRes] = await Promise.all([
        aiApi.status().catch(() => null),
        aiApi.sessions().catch(() => null),
      ])
      if (statusRes?.data?.data) {
        setStatus(statusRes.data.data)
      }
      if (sessionsRes?.data?.data) {
        setSessions(sessionsRes.data.data)
      }
    } catch (err) {
      console.error('Failed to load AI status/sessions:', err)
    }
  }

  const handleSelectSession = async (sessionId: string) => {
    setCurrentSessionId(sessionId)
    try {
      const res = await aiApi.session(sessionId)
      if (res?.data?.data?.messages) {
        setMessages(res.data.data.messages)
      }
    } catch (err) {
      console.error('Failed to load session messages:', err)
    }
  }

  const handleNewChat = () => {
    setCurrentSessionId(undefined)
    setMessages([])
    setInputQuery('')
  }

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inputQuery.trim() || isSending) return

    const question = inputQuery.trim()
    setInputQuery('')

    const tempUserMsg = {
      role: 'USER',
      content: question,
      createdAt: new Date().toISOString(),
    }
    setMessages((prev) => [...prev, tempUserMsg])
    setIsSending(true)

    try {
      const res = await aiApi.chat({
        question,
        sessionId: currentSessionId,
      })

      if (res?.data?.data) {
        const { answer, sources, sessionId } = res.data.data
        if (!currentSessionId && sessionId) {
          setCurrentSessionId(sessionId)
          loadStatusAndSessions()
        }

        const assistantMsg = {
          role: 'ASSISTANT',
          content: answer,
          sources: sources || [],
          createdAt: new Date().toISOString(),
        }
        setMessages((prev) => [...prev, assistantMsg])
      }
    } catch (err: any) {
      const errorMsg = {
        role: 'ASSISTANT',
        content:
          err.response?.data?.message ||
          'Failed to retrieve answer from document index. Please ensure OpenAI API key is set in configuration.',
        isError: true,
        createdAt: new Date().toISOString(),
      }
      setMessages((prev) => [...prev, errorMsg])
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="h-[calc(100vh-8rem)] flex gap-6 max-w-7xl mx-auto">
      {/* Sessions Sidebar */}
      <div className="w-72 card flex flex-col overflow-hidden flex-shrink-0">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <span className="font-bold text-slate-800 dark:text-white text-sm">Document Assistant</span>
          <button
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 bg-indigo-50 dark:bg-indigo-950/80 hover:bg-indigo-100 text-indigo-700 dark:text-indigo-300 rounded-lg text-xs font-semibold transition"
          >
            <Plus className="w-3.5 h-3.5" /> New
          </button>
        </div>

        {/* Index Status indicator */}
        <div className="px-4 py-3 bg-slate-50 dark:bg-slate-900/60 border-b border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-slate-500 dark:text-slate-400 font-medium">Indexed Chunks:</span>
            <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">{status?.indexedChunks ?? 0}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-slate-500 dark:text-slate-400 font-medium">LLM Provider:</span>
            <span
              className={`font-semibold ${
                status?.configured ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'
              }`}
            >
              {status?.configured ? 'OpenAI GPT-4o' : 'Fallback Lexical'}
            </span>
          </div>
        </div>

        {/* Session history list */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {sessions.length === 0 ? (
            <p className="text-center text-xs text-slate-400 py-8">No conversation history yet</p>
          ) : (
            sessions.map((s) => (
              <button
                key={s.id}
                onClick={() => handleSelectSession(s.id)}
                className={`w-full text-left p-2.5 rounded-lg text-xs transition flex items-center gap-2.5 ${
                  currentSessionId === s.id
                    ? 'bg-indigo-50 dark:bg-indigo-950/80 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-100 dark:border-indigo-800'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5 flex-shrink-0 text-slate-400" />
                <span className="truncate">{s.title || 'Conversation'}</span>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Main Chat Interface */}
      <div className="flex-1 card flex flex-col overflow-hidden">
        {/* Banner if OpenAI is offline / unconfigured */}
        {status && !status.configured && (
          <div className="bg-amber-50 dark:bg-amber-950/60 border-b border-amber-200 dark:border-amber-800/80 px-4 py-2.5 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-600 flex-shrink-0" />
            <span>
              <strong>Note:</strong> OPENAI_API_KEY is not configured. Falling back to keyword search and contextual matching across parsed PDF/TXT documents.
            </span>
          </div>
        )}

        {/* Messages Stream */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto">
              <div className="p-4 bg-indigo-50 dark:bg-indigo-950/60 rounded-2xl text-indigo-600 dark:text-indigo-400 mb-4 shadow-sm">
                <Sparkles className="w-8 h-8" />
              </div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">AI Document Intelligence</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 mb-6 leading-relaxed">
                Ask questions across all PDF reports, specifications, and text files stored in your CloudVault tenant. Answers include verifiable source citations.
              </p>
              <div className="grid grid-cols-1 gap-2 w-full text-left">
                {[
                  'What are the key terms in the uploaded agreement?',
                  'Summarize the financial highlights in the latest report',
                  'Which documents mention invoice or payment instructions?',
                ].map((prompt, idx) => (
                  <button
                    key={idx}
                    onClick={() => setInputQuery(prompt)}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-indigo-300 dark:hover:border-indigo-600 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 text-xs text-slate-700 dark:text-slate-300 transition"
                  >
                    "{prompt}"
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg, idx) => (
              <div
                key={idx}
                className={`flex gap-3.5 ${msg.role === 'USER' ? 'justify-end' : 'justify-start'}`}
              >
                {msg.role !== 'USER' && (
                  <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center flex-shrink-0 text-xs shadow-sm">
                    <Bot className="w-4 h-4" />
                  </div>
                )}

                <div
                  className={`max-w-2xl rounded-2xl p-4 text-sm leading-relaxed ${
                    msg.role === 'USER'
                      ? 'bg-indigo-600 text-white rounded-br-none shadow-sm shadow-indigo-600/20'
                      : 'bg-slate-50 dark:bg-slate-800/80 border border-slate-200/80 dark:border-slate-700/80 text-slate-800 dark:text-slate-100 rounded-bl-none'
                  }`}
                >
                  <p className="whitespace-pre-wrap">{msg.content}</p>

                  {/* Sources citation badges */}
                  {msg.sources && msg.sources.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200/60 dark:border-slate-700/60">
                      <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider mb-1.5">
                        Referenced Sources:
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.sources.map((src: any, sIdx: number) => (
                          <span
                            key={sIdx}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-mono text-slate-700 dark:text-slate-300 shadow-sm"
                          >
                            <FileText className="w-3 h-3 text-indigo-500" />
                            <span className="truncate max-w-[140px]">{src.filename || 'Document'}</span>
                            {src.score && (
                              <span className="text-[10px] text-slate-400">
                                ({Math.round(src.score * 100)}%)
                              </span>
                            )}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {msg.role === 'USER' && (
                  <div className="w-7 h-7 rounded-full bg-slate-800 dark:bg-slate-700 text-white flex items-center justify-center flex-shrink-0 text-xs">
                    <User className="w-4 h-4" />
                  </div>
                )}
              </div>
            ))
          )}
          {isSending && (
            <div className="flex gap-3.5 items-center text-xs text-indigo-600 dark:text-indigo-400 font-medium">
              <div className="w-7 h-7 rounded-full bg-indigo-600 text-white flex items-center justify-center animate-pulse">
                <Bot className="w-4 h-4" />
              </div>
              <span className="animate-pulse">Searching vector chunks & generating answer...</span>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input box */}
        <form onSubmit={handleSend} className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 flex gap-2">
          <input
            type="text"
            value={inputQuery}
            onChange={(e) => setInputQuery(e.target.value)}
            placeholder="Ask a question about your uploaded documents..."
            className="input flex-1"
          />
          <button
            type="submit"
            disabled={!inputQuery.trim() || isSending}
            className="btn-primary text-xs flex items-center gap-1.5 px-4"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  )
}
