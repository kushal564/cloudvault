import React from 'react'

/**
 * Safe, zero-dependency Markdown renderer for CloudVault AI responses.
 * Renders bold, italic, inline code, code blocks, headings, ordered lists,
 * and unordered lists using native React JSX without dangerouslySetInnerHTML.
 */
export const MarkdownView = ({ content }) => {
  if (!content) return null

  // Split content into lines for block-level parsing
  const lines = content.split('\n')
  const blocks = []
  let currentList = null // { type: 'ul' | 'ol', items: [] }
  let inCodeBlock = false
  let codeBlockLines = []
  let codeBlockLang = ''

  const flushList = () => {
    if (currentList) {
      if (currentList.type === 'ul') {
        blocks.push({
          type: 'ul',
          items: currentList.items,
          key: `ul-${blocks.length}`,
        })
      } else {
        blocks.push({
          type: 'ol',
          items: currentList.items,
          key: `ol-${blocks.length}`,
        })
      }
      currentList = null
    }
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Code block toggle (```)
    if (line.trim().startsWith('```')) {
      if (inCodeBlock) {
        blocks.push({
          type: 'codeblock',
          code: codeBlockLines.join('\n'),
          lang: codeBlockLang,
          key: `code-${blocks.length}`,
        })
        codeBlockLines = []
        codeBlockLang = ''
        inCodeBlock = false
      } else {
        flushList()
        inCodeBlock = true
        codeBlockLang = line.trim().slice(3).trim()
      }
      continue
    }

    if (inCodeBlock) {
      codeBlockLines.push(line)
      continue
    }

    const trimmed = line.trim()

    // Blank line
    if (!trimmed) {
      flushList()
      continue
    }

    // Headings: #, ##, ###
    if (trimmed.startsWith('#')) {
      flushList()
      const match = trimmed.match(/^(#{1,6})\s+(.*)$/)
      if (match) {
        const level = match[1].length
        blocks.push({
          type: 'heading',
          level,
          text: match[2],
          key: `h-${blocks.length}`,
        })
        continue
      }
    }

    // Unordered List: *, -, +
    const ulMatch = trimmed.match(/^[-*+]\s+(.*)$/)
    if (ulMatch) {
      if (!currentList || currentList.type !== 'ul') {
        flushList()
        currentList = { type: 'ul', items: [] }
      }
      currentList.items.push(ulMatch[1])
      continue
    }

    // Ordered List: 1., 2., etc.
    const olMatch = trimmed.match(/^(\d+)\.\s+(.*)$/)
    if (olMatch) {
      if (!currentList || currentList.type !== 'ol') {
        flushList()
        currentList = { type: 'ol', items: [] }
      }
      currentList.items.push(olMatch[2])
      continue
    }

    // Normal paragraph
    flushList()
    blocks.push({
      type: 'p',
      text: line,
      key: `p-${blocks.length}`,
    })
  }

  flushList()

  if (inCodeBlock && codeBlockLines.length > 0) {
    blocks.push({
      type: 'codeblock',
      code: codeBlockLines.join('\n'),
      lang: codeBlockLang,
      key: `code-${blocks.length}`,
    })
  }

  return (
    <div className="markdown-content" style={{ fontSize: '13px', lineHeight: '1.65' }}>
      {blocks.map((block) => {
        switch (block.type) {
          case 'heading': {
            const fontSizes = { 1: '16px', 2: '15px', 3: '14px', 4: '13px' }
            const size = fontSizes[block.level] || '13px'
            return (
              <div
                key={block.key}
                style={{
                  fontSize: size,
                  fontWeight: 700,
                  marginTop: '12px',
                  marginBottom: '6px',
                  color: 'var(--text-primary)',
                }}
              >
                {renderInline(block.text)}
              </div>
            )
          }
          case 'ul':
            return (
              <ul
                key={block.key}
                style={{
                  margin: '6px 0',
                  paddingLeft: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                }}
              >
                {block.items.map((item, idx) => (
                  <li key={idx} style={{ color: 'var(--text-primary)' }}>
                    {renderInline(item)}
                  </li>
                ))}
              </ul>
            )
          case 'ol':
            return (
              <ol
                key={block.key}
                style={{
                  margin: '6px 0',
                  paddingLeft: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '6px',
                }}
              >
                {block.items.map((item, idx) => (
                  <li key={idx} style={{ color: 'var(--text-primary)' }}>
                    {renderInline(item)}
                  </li>
                ))}
              </ol>
            )
          case 'codeblock':
            return (
              <pre
                key={block.key}
                style={{
                  background: 'var(--bg-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '6px',
                  padding: '10px 14px',
                  overflowX: 'auto',
                  fontSize: '12px',
                  margin: '8px 0',
                  fontFamily: 'monospace',
                  color: 'var(--text-primary)',
                }}
              >
                <code>{block.code}</code>
              </pre>
            )
          case 'p':
          default:
            return (
              <p
                key={block.key}
                style={{
                  margin: '6px 0',
                  color: 'var(--text-primary)',
                  overflowWrap: 'anywhere',
                }}
              >
                {renderInline(block.text)}
              </p>
            )
        }
      })}
    </div>
  )
}

/**
 * Parses inline formatting:
 * **bold**, *italic*, `code`, and [links](url) safely without dangerouslySetInnerHTML.
 */
function renderInline(text) {
  if (!text) return null

  // Regex to match **bold**, *italic*, `code`, or [text](url)
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g
  const parts = text.split(tokenRegex)

  return parts.map((part, index) => {
    if (!part) return null

    // Bold: **text**
    if (part.startsWith('**') && part.endsWith('**') && part.length >= 4) {
      return (
        <strong key={index} style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
          {part.slice(2, -2)}
        </strong>
      )
    }

    // Italic: *text*
    if (part.startsWith('*') && part.endsWith('*') && part.length >= 2) {
      return (
        <em key={index} style={{ fontStyle: 'italic' }}>
          {part.slice(1, -1)}
        </em>
      )
    }

    // Inline code: `code`
    if (part.startsWith('`') && part.endsWith('`') && part.length >= 2) {
      return (
        <code
          key={index}
          style={{
            background: 'var(--bg-subtle, rgba(255,255,255,0.06))',
            border: '1px solid var(--border-subtle, rgba(255,255,255,0.1))',
            borderRadius: '4px',
            padding: '2px 5px',
            fontSize: '12px',
            fontFamily: 'monospace',
            color: 'var(--accent-text)',
          }}
        >
          {part.slice(1, -1)}
        </code>
      )
    }

    // Link: [label](url)
    const linkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
    if (linkMatch) {
      const href = linkMatch[2]
      const isSafe = href.startsWith('http://') || href.startsWith('https://') || href.startsWith('#')
      return (
        <a
          key={index}
          href={isSafe ? href : '#'}
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--accent-hover)', textDecoration: 'underline' }}
        >
          {linkMatch[1]}
        </a>
      )
    }

    return part
  })
}
