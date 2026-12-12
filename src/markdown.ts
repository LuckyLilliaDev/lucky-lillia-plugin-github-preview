// Minimal Markdown -> HTML fallback renderer for GitHub card bodies when body_html is absent.

export function escapeHtml(source: string): string {
  return source.replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c] as string))
}

function inline(text: string): string {
  let out = escapeHtml(text)
  const codes: string[] = []
  out = out.replace(/`([^`]+)`/g, (_, code: string) => {
    codes.push(`<code>${code}</code>`)
    return `\u0000C${codes.length - 1}\u0000`
  })

  out = out
    .replace(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, '<img alt="$1" src="$2"/>')
    .replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+&quot;[^&]*&quot;)?\)/g, '<a href="$2">$1</a>')
    .replace(/(^|[\s(])(https?:\/\/[^\s<>()]+)/g, '$1<a href="$2">$2</a>')
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/__([^_]+)__/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/~~([^~]+)~~/g, '<del>$1</del>')

  return out.replace(/\u0000C(\d+)\u0000/g, (_, i: string) => codes[Number(i)])
}

function renderTable(rows: string[]): string {
  const cells = (line: string) => line.replace(/^\||\|$/g, '').split('|').map(c => c.trim())
  const head = cells(rows[0]).map(c => `<th>${inline(c)}</th>`).join('')
  const body = rows.slice(2)
    .map(r => `<tr>${cells(r).map(c => `<td>${inline(c)}</td>`).join('')}</tr>`)
    .join('')
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
}

const TABLE_DIVIDER = /^\|?[\s:-]*-[\s|:-]*$/

export function renderMarkdown(source: string): string {
  if (!source) return ''
  const lines = source
    .replace(/\r\n?/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .split('\n')

  const out: string[] = []
  let listType: 'ul' | 'ol' | null = null
  let quoting = false

  const closeList = () => { if (listType) { out.push(`</${listType}>`); listType = null } }
  const closeQuote = () => { if (quoting) { out.push('</blockquote>'); quoting = false } }
  const closeAll = () => { closeList(); closeQuote() }

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i]

    const fence = line.match(/^\s*```+\s*(\S*)/)
    if (fence) {
      closeAll()
      const code: string[] = []
      while (++i < lines.length && !/^\s*```+\s*$/.test(lines[i])) code.push(lines[i])
      out.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`)
      continue
    }

    if (line.includes('|') && lines[i + 1] && TABLE_DIVIDER.test(lines[i + 1].trim())) {
      closeAll()
      const rows = [line, lines[i + 1]]
      while (i + 2 < lines.length && lines[i + 2].includes('|')) rows.push(lines[++i + 1])
      i++
      out.push(renderTable(rows))
      continue
    }

    if (!line.trim()) { closeAll(); continue }

    const quote = line.match(/^\s*>\s?(.*)$/)
    if (quote) {
      closeList()
      if (!quoting) { out.push('<blockquote>'); quoting = true }
      line = quote[1]
      if (!line.trim()) continue
    } else {
      closeQuote()
    }

    if (/^\s*(?:---+|\*\*\*+|___+)\s*$/.test(line)) { closeList(); out.push('<hr/>'); continue }

    const heading = line.match(/^\s*(#{1,6})\s+(.*)$/)
    if (heading) {
      closeList()
      out.push(`<h${heading[1].length}>${inline(heading[2])}</h${heading[1].length}>`)
      continue
    }

    const bullet = line.match(/^\s*[-*+]\s+(.*)$/)
    const numbered = line.match(/^\s*\d+[.)]\s+(.*)$/)
    if (bullet || numbered) {
      const want = bullet ? 'ul' : 'ol'
      if (listType !== want) { closeList(); out.push(`<${want}>`); listType = want }
      const item = (bullet ?? numbered)![1]
      const task = item.match(/^\[([ xX])\]\s+(.*)$/)
      if (task) {
        const mark = task[1] === ' ' ? '☐' : '☑'
        out.push(`<li class="task">${mark} ${inline(task[2])}</li>`)
      } else {
        out.push(`<li>${inline(item)}</li>`)
      }
      continue
    }

    closeList()
    out.push(`<p>${inline(line)}</p>`)
  }

  closeAll()
  return out.join('\n')
}

export function truncate(source: string, limit: number): string {
  if (!source || source.length <= limit) return source ?? ''
  const cut = source.slice(0, limit)
  const at = Math.max(cut.lastIndexOf('\n\n'), cut.lastIndexOf('\n'))
  return (at > limit * 0.4 ? cut.slice(0, at) : cut).trimEnd() + '\n\n…'
}
