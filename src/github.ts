import type { Context } from '@luckylillia-dev/plugin-sdk'
import type { PuppeteerApi, Shot } from '@luckylillia-dev/plugin-puppeteer'
import { avatar, cardPage, formatCount, formatDate, icon, type IconName, label, langDot, pill, type StateTone } from './card.js'
import type { Config } from './config.js'
import { matchRepoFilter, type RepoFilterRule } from './filter.js'
import { escapeHtml, renderMarkdown, truncate } from './markdown.js'

const API = 'https://api.github.com'
const BODY_LIMIT = 4000
const FILE_MAX_LINES = 40
const FILE_CONTEXT_LINES = 3

const FILE_LANG: Record<string, string> = {
  ts: 'ts', tsx: 'tsx', mts: 'ts', cts: 'ts', js: 'js', jsx: 'jsx', mjs: 'js', cjs: 'js',
  py: 'py', rb: 'rb', go: 'go', rs: 'rs', java: 'java', kt: 'kotlin', kts: 'kotlin',
  c: 'c', h: 'c', cpp: 'cpp', cxx: 'cpp', cc: 'cpp', hpp: 'cpp', cs: 'csharp',
  php: 'php', swift: 'swift', scala: 'scala', lua: 'lua', dart: 'dart',
  sh: 'bash', bash: 'bash', zsh: 'bash', fish: 'bash', ps1: 'powershell',
  sql: 'sql', html: 'html', htm: 'html', css: 'css', scss: 'scss', less: 'less',
  vue: 'vue', svelte: 'svelte', json: 'json', jsonc: 'jsonc', yml: 'yaml', yaml: 'yaml',
  toml: 'toml', ini: 'ini', xml: 'xml', md: 'markdown', mdx: 'markdown',
  dockerfile: 'dockerfile', makefile: 'makefile', gradle: 'groovy', proto: 'proto',
}

function fileLang(name: string): string {
  const lower = name.toLowerCase()
  const ext = lower.includes('.') ? lower.slice(lower.lastIndexOf('.') + 1) : lower
  return FILE_LANG[ext] ?? ''
}

function formatBytes(n: number): string {
  if (!n) return ''
  if (n < 1024) return `${n} B`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`
  return `${(n / 1024 / 1024).toFixed(1)} MB`
}

function codeFence(code: string): string {
  let n = 3
  for (const m of code.matchAll(/^\s*(`{3,})/gm)) n = Math.max(n, m[1].length + 1)
  return '`'.repeat(n)
}

export type Kind = 'repo' | 'issue' | 'pull' | 'release' | 'commit' | 'user' | 'file'

export interface GithubMeta {
  owner: string
  repo: string
  kind: Kind
  number?: number
  tag?: string
  sha?: string
  ref?: string
  path?: string
  lines?: [number, number]
}

export interface GithubTarget {
  kind: Kind
  url: string
  key: string
  meta: GithubMeta
}

const RESERVED_OWNERS = new Set([
  'about', 'account', 'apps', 'blog', 'codespaces', 'collections', 'contact', 'copilot',
  'customer-stories', 'dashboard', 'edu', 'enterprise', 'events', 'explore', 'features',
  'git-lfs', 'home', 'issues', 'join', 'login', 'logout', 'marketplace', 'mobile', 'new',
  'nonprofit', 'notifications', 'open-source', 'organizations', 'premium-support', 'pricing',
  'pulls', 'readme', 'resources', 'search', 'security', 'sessions', 'settings', 'signup',
  'site', 'sitemap', 'solutions', 'sponsors', 'stars', 'team', 'topics', 'trending',
  'watching', 'why-github',
])

const REPO_SUBPAGES = new Set([
  'actions', 'branches', 'compare', 'deployments', 'discussions', 'forks', 'graphs',
  'issues', 'labels', 'milestones', 'network', 'packages', 'projects', 'pulse', 'security',
  'settings', 'stargazers', 'tags', 'tree', 'watchers', 'wiki',
])

const URL_PATTERN = /https?:\/\/(?:www\.)?github\.com\/[^\s<>"'`|\\，。；：！？、（）【】《》]+/gi
const TRAILING_JUNK = /[.,;:!?'")\]}>]+$/

function parseLineRange(hash: string): [number, number] | undefined {
  const m = /^#L(\d+)(?:-L?(\d+))?$/.exec(hash)
  if (!m) return
  const a = Number(m[1])
  const b = m[2] ? Number(m[2]) : a
  if (!a || !b) return
  return a <= b ? [a, b] : [b, a]
}

export function parseGithubUrl(raw: string): GithubMeta | null {
  let url: URL
  try {
    url = new URL(raw)
  } catch {
    return null
  }
  let segs: string[]
  try {
    segs = url.pathname.split('/').filter(Boolean).map(s => decodeURIComponent(s))
  } catch {
    return null
  }
  if (!segs.length) return null

  if (segs[0] === 'orgs' && segs[1]) return { owner: segs[1], repo: '', kind: 'user' }
  if (RESERVED_OWNERS.has(segs[0].toLowerCase())) return null

  const [owner, repo, section] = segs
  if (!repo) return { owner, repo: '', kind: 'user' }
  if (repo.endsWith('.git')) return null
  if (!section) return { owner, repo, kind: 'repo' }

  const number = Number(segs[3])
  switch (section) {
    case 'issues':
      if (Number.isInteger(number) && number > 0) return { owner, repo, kind: 'issue', number }
      break
    case 'pull':
    case 'pulls':
      if (Number.isInteger(number) && number > 0) return { owner, repo, kind: 'pull', number }
      break
    case 'releases':
      if (segs[3] === 'tag' && segs[4]) return { owner, repo, kind: 'release', tag: segs.slice(4).join('/') }
      if (!segs[3] || segs[3] === 'latest') return { owner, repo, kind: 'release', tag: '' }
      break
    case 'commit':
      if (segs[3]) return { owner, repo, kind: 'commit', sha: segs[3] }
      break
    case 'commits':
      if (segs[3] && /^[0-9a-f]{7,40}$/i.test(segs[3])) return { owner, repo, kind: 'commit', sha: segs[3] }
      break
    case 'blob':
      if (segs[3] && segs[4]) {
        return {
          owner,
          repo,
          kind: 'file',
          ref: segs[3],
          path: segs.slice(4).join('/'),
          lines: parseLineRange(url.hash),
        }
      }
      break
  }
  if (REPO_SUBPAGES.has(section)) return { owner, repo, kind: 'repo' }
  return { owner, repo, kind: 'repo' }
}

function canonicalUrl(meta: GithubMeta): string {
  const base = `https://github.com/${meta.owner}`
  switch (meta.kind) {
    case 'user': return base
    case 'issue': return `${base}/${meta.repo}/issues/${meta.number}`
    case 'pull': return `${base}/${meta.repo}/pull/${meta.number}`
    case 'release': return meta.tag
      ? `${base}/${meta.repo}/releases/tag/${meta.tag.split('/').map(encodeURIComponent).join('/')}`
      : `${base}/${meta.repo}/releases/latest`
    case 'commit': return `${base}/${meta.repo}/commit/${meta.sha}`
    case 'file': {
      const path = `${base}/${meta.repo}/blob/${meta.ref}/${meta.path}`
      if (!meta.lines) return path
      const [a, b] = meta.lines
      return `${path}#L${a}${b === a ? '' : `-L${b}`}`
    }
    default: return `${base}/${meta.repo}`
  }
}

function dedupeKey(meta: GithubMeta): string {
  const repo = `${meta.owner}/${meta.repo}`
  switch (meta.kind) {
    case 'user': return `github:@${meta.owner}`
    case 'issue':
    case 'pull': return `github:${repo}#${meta.number}`
    case 'release': return `github:${repo}@${meta.tag || 'latest'}`
    case 'commit': return `github:${repo}~${meta.sha}`
    case 'file': return `github:${repo}/blob/${meta.ref}/${meta.path}${meta.lines ? `#${meta.lines.join('-')}` : ''}`
    default: return `github:${repo}`
  }
}

export function detectGithubTargets(text: string): GithubTarget[] {
  const targets: GithubTarget[] = []
  const seen = new Set<string>()
  for (const match of text.matchAll(URL_PATTERN)) {
    const meta = parseGithubUrl(match[0].replace(TRAILING_JUNK, ''))
    if (!meta) continue
    const key = dedupeKey(meta)
    if (seen.has(key)) continue
    seen.add(key)
    targets.push({ kind: meta.kind, url: canonicalUrl(meta), key, meta })
  }
  return targets
}

export function absolutize(html: string, meta: GithubMeta, dir = ''): string {
  if (!html) return html
  const rawBase = `https://raw.githubusercontent.com/${meta.owner}/${meta.repo}/HEAD/${dir}`
  const fix = (url: string) => {
    if (!url || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(url)) return url
    try {
      return new URL(url, url.startsWith('/') ? 'https://github.com/' : rawBase).href
    } catch {
      return url
    }
  }
  const fixAttrs = (tag: string) => tag
    .replace(/(\s)src="([^"]*)"/g, (_, space: string, url: string) => `${space}src="${fix(url)}"`)
    .replace(/(\s)srcset="([^"]*)"/g, (_, space: string, list: string) => {
      const fixed = list.split(',').map(part => {
        const [url, ...rest] = part.trim().split(/\s+/)
        return [fix(url), ...rest].join(' ')
      }).join(', ')
      return `${space}srcset="${fixed}"`
    })

  return html.replace(/<(?:img|source|video|audio|iframe|embed|track)\b[^>]*>/gi, fixAttrs)
}

function readmeDir(html: string): string {
  const path = html.match(/\bdata-path="([^"]*)"/)?.[1] ?? ''
  return path.includes('/') ? path.slice(0, path.lastIndexOf('/') + 1) : ''
}

function bodyHtml(data: { body_html?: string; body?: string }, meta: GithubMeta): string {
  if (data.body_html) return absolutize(data.body_html, meta)
  if (data.body) return absolutize(renderMarkdown(truncate(data.body, BODY_LIMIT)), meta)
  return '<p class="empty">(无正文)</p>'
}

function metaLine(parts: string[]): string {
  return `<div class="meta">${parts.filter(Boolean).join('<span class="sep">·</span>')}</div>`
}

function labelsRow(labels: any[]): string {
  if (!labels?.length) return ''
  return `<div class="labels">${labels.map(l => label(l.name, l.color)).join('')}</div>`
}

function repoHead(meta: GithubMeta, right = ''): string {
  return `<div class="card-head">${icon('repo')}<span class="repo">${escapeHtml(meta.owner)}/${escapeHtml(meta.repo)}</span>${right ? `<span class="spacer">${right}</span>` : ''}</div>`
}

function issueState(data: any): string {
  if (data.state === 'open') return pill('open', 'issueOpened', 'Open')
  const skipped = data.state_reason === 'not_planned'
  return pill(skipped ? 'draft' : 'done', skipped ? 'skip' : 'issueClosed', skipped ? 'Closed as not planned' : 'Closed')
}

function pullState(data: any): [StateTone, string] {
  if (data.merged) return ['merged', 'Merged']
  if (data.draft) return ['draft', 'Draft']
  return data.state === 'open' ? ['open', 'Open'] : ['closed', 'Closed']
}

const CONTRIB_COLORS = ['#ebedf0', '#9be9a8', '#40c463', '#30a14e', '#216e39']

function contribGraph(data: { total: string; days: { date: string; level: number }[] }): string {
  const { total, days } = data
  const CELL = 10
  const GAP = 3
  const COL = CELL + GAP
  const lead = new Date(days[0].date + 'T00:00:00Z').getUTCDay()
  const cells: ({ date: string; level: number } | null)[] = [...Array(lead).fill(null), ...days]

  const boxes = cells.map(d => d
    ? `<i style="background:${CONTRIB_COLORS[d.level] ?? CONTRIB_COLORS[0]}"></i>`
    : '<i style="background:transparent"></i>').join('')

  const labels: string[] = []
  let lastMonth = -1
  let lastCol = -10
  const totalCols = Math.ceil(cells.length / 7)
  for (let c = 0; c < totalCols; c++) {
    const first = cells.slice(c * 7, c * 7 + 7).find(Boolean)
    if (!first) continue
    const month = new Date(first.date + 'T00:00:00Z').getUTCMonth()
    if (month !== lastMonth && c - lastCol >= 3) {
      labels.push(`<span style="left:${c * COL}px">${month + 1}月</span>`)
      lastCol = c
    }
    lastMonth = month
  }

  const legend = CONTRIB_COLORS.map(c => `<i style="background:${c}"></i>`).join('')
  return `<div class="contrib">
    <div class="contrib-title">${icon('commit', 16)} 过去一年 ${escapeHtml(total || String(days.length))} 次贡献</div>
    <div class="contrib-months">${labels.join('')}</div>
    <div class="contrib-grid">${boxes}</div>
    <div class="contrib-legend">少 ${legend} 多</div>
  </div>`
}

function commentBlock(c: any, meta: GithubMeta): string {
  const body = c.body_html
    ? absolutize(c.body_html, meta)
    : c.body
      ? absolutize(renderMarkdown(truncate(c.body, 1500)), meta)
      : '<p class="empty">(无内容)</p>'
  return `<div class="comment">
    <div class="comment-head">${avatar(c.user?.avatar_url, 20)}<b>${escapeHtml(c.user?.login ?? '')}</b><span class="when">${formatDate(c.created_at)}</span></div>
    <div class="md">${body}</div>
  </div>`
}

function commentsSection(total: number, head: any[], tail: any[], hidden: number, meta: GithubMeta): string {
  if (!head.length && !tail.length) return ''
  const parts = [
    `<div class="comments-title">${icon('comment', 16)} 评论 ${total}</div>`,
    ...head.map(c => commentBlock(c, meta)),
  ]
  if (hidden > 0) parts.push(`<div class="comments-gap">中间 ${hidden} 条评论已省略</div>`)
  parts.push(...tail.map(c => commentBlock(c, meta)))
  return `<div class="comments">${parts.join('')}</div>`
}

export interface GithubRenderEnv {
  ctx: Context
  config: Config
  signal: AbortSignal
  blockedRules?: readonly RepoFilterRule[]
}

function request(env: GithubRenderEnv) {
  const headers: Record<string, string> = {
    'User-Agent': 'luckylillia-plugin-github-preview',
    'X-GitHub-Api-Version': '2022-11-28',
  }
  const token = env.config.githubToken.trim()
  if (token) headers.Authorization = `Bearer ${token}`
  const timeout = env.config.timeout
  const signal = env.signal
  return {
    json: <T = any>(path: string, accept = 'application/vnd.github+json') =>
      env.ctx.http.get<T>(API + path, {
        headers: { ...headers, Accept: accept },
        responseType: 'json',
        timeout,
        signal,
      }),
    html: (path: string) =>
      env.ctx.http.get<string>(API + path, {
        headers: { ...headers, Accept: 'application/vnd.github.html' },
        responseType: 'text',
        timeout,
        signal,
      }),
    markdown: (text: string) =>
      env.ctx.http.post<string>(API + '/markdown', { text, mode: 'gfm' }, {
        headers: { ...headers, Accept: 'text/html' },
        responseType: 'text',
        timeout,
        signal,
      }),
  }
}

function renderCard(env: GithubRenderEnv, cardHtml: string): Promise<Shot | null> {
  const puppeteer = env.ctx.get('puppeteer') as PuppeteerApi
  return puppeteer.renderHtml(cardPage(env.config.cardWidth, cardHtml), {
    width: env.config.cardWidth,
    maxHeight: env.config.maxHeight,
    maxBytes: env.config.maxBytes * 1024,
    scale: env.config.scale,
    timeout: env.config.timeout,
    signal: env.signal,
  })
}

async function fetchComments(env: GithubRenderEnv, meta: GithubMeta, number: number, total: number) {
  const none = { head: [] as any[], tail: [] as any[], hidden: 0 }
  const limit = env.config.maxComments
  if (!limit || !total || !number) return none
  const api = request(env)
  const base = `/repos/${meta.owner}/${meta.repo}/issues/${number}/comments`
  const accept = 'application/vnd.github.full+json'

  if (total <= limit) {
    const all = await api.json<any[]>(`${base}?per_page=${Math.min(total, 100)}`, accept)
    return { head: all, tail: [] as any[], hidden: 0 }
  }
  const headN = Math.ceil(limit / 2)
  const tailN = limit - headN
  const head = await api.json<any[]>(`${base}?per_page=${headN}`, accept)
  const lastPage = Math.ceil(total / tailN)
  let tail = await api.json<any[]>(`${base}?per_page=${tailN}&page=${lastPage}`, accept)
  if (tail.length < tailN && lastPage > 1) {
    const prev = await api.json<any[]>(`${base}?per_page=${tailN}&page=${lastPage - 1}`, accept)
    tail = [...prev, ...tail].slice(-tailN)
  }
  const seen = new Set(head.map(c => c.id))
  tail = tail.filter(c => !seen.has(c.id))
  return { head, tail, hidden: Math.max(0, total - head.length - tail.length) }
}

async function issueCard(env: GithubRenderEnv, meta: GithubMeta, data: any): Promise<Shot | null> {
  const { head, tail, hidden } = await fetchComments(env, meta, data.number, data.comments ?? 0)
    .catch(error => {
      if (!env.signal.aborted) env.ctx.logger('github-preview').debug('拉取 Issue 评论失败：%o', error)
      return { head: [] as any[], tail: [] as any[], hidden: 0 }
    })
  const body = `
    <div class="title">${issueState(data)}${escapeHtml(data.title)} <span class="num">#${data.number}</span></div>
    ${metaLine([
      `${avatar(data.user?.avatar_url)}<b>${escapeHtml(data.user?.login ?? '')}</b>`,
      `${formatDate(data.created_at)} 提出`,
      `${icon('comment', 14)} ${data.comments} 条评论`,
    ])}
    ${labelsRow(data.labels)}
    <div class="md">${bodyHtml(data, meta)}</div>
    ${commentsSection(data.comments ?? 0, head, tail, hidden, meta)}`
  return renderCard(env, `<div class="card">${repoHead(meta)}<div class="card-body">${body}</div></div>`)
}

async function renderIssue(env: GithubRenderEnv, meta: GithubMeta): Promise<Shot | null> {
  const api = request(env)
  const data = await api.json(`/repos/${meta.owner}/${meta.repo}/issues/${meta.number}`, 'application/vnd.github.full+json')
  if (data.pull_request) return renderPull(env, { ...meta, number: data.number }, data)
  return issueCard(env, meta, data)
}

async function renderPull(env: GithubRenderEnv, meta: GithubMeta, issueData?: any): Promise<Shot | null> {
  const api = request(env)
  const number = meta.number ?? issueData?.number
  let data: any
  try {
    data = await api.json(`/repos/${meta.owner}/${meta.repo}/pulls/${number}`, 'application/vnd.github.full+json')
  } catch (error) {
    if (env.signal.aborted) throw error
    env.ctx.logger('github-preview').debug('pulls 接口失败，退回 issue 卡片：%o', error)
    if (issueData) return issueCard(env, meta, issueData)
    return renderIssue(env, { ...meta, kind: 'issue', number })
  }

  const [tone, stateText] = pullState(data)
  const stateIcon: IconName = data.merged ? 'merged' : data.draft ? 'draft' : 'pullRequest'
  const branches = `<span class="branch">${escapeHtml(data.base?.ref ?? '')}</span> ${icon('pullRequest', 14)} <span class="branch">${escapeHtml(data.head?.label ?? data.head?.ref ?? '')}</span>`

  const body = `
    <div class="title">${pill(tone, stateIcon, stateText)}${escapeHtml(data.title)} <span class="num">#${data.number}</span></div>
    <div class="head-row">${branches}</div>
    ${metaLine([
      `${avatar(data.user?.avatar_url)}<b>${escapeHtml(data.user?.login ?? '')}</b>`,
      `${formatDate(data.merged_at || data.created_at)} ${data.merged ? '合并' : '提出'}`,
    ])}
    <div class="stats">
      <span class="item">${icon('file', 14)} ${data.changed_files ?? 0} 个文件</span>
      <span class="item"><span class="add">+${data.additions ?? 0}</span> <span class="del">-${data.deletions ?? 0}</span></span>
      <span class="item">${icon('commit', 14)} ${data.commits ?? 0} 次提交</span>
      <span class="item">${icon('comment', 14)} ${(data.comments ?? 0) + (data.review_comments ?? 0)} 条评论</span>
    </div>
    ${labelsRow(data.labels)}
    <div class="md">${bodyHtml(data, meta)}</div>`
  return renderCard(env, `<div class="card">${repoHead(meta)}<div class="card-body">${body}</div></div>`)
}

async function renderRelease(env: GithubRenderEnv, meta: GithubMeta): Promise<Shot | null> {
  const api = request(env)
  const path = meta.tag
    ? `/repos/${meta.owner}/${meta.repo}/releases/tags/${meta.tag.split('/').map(encodeURIComponent).join('/')}`
    : `/repos/${meta.owner}/${meta.repo}/releases/latest`
  const data = await api.json(path, 'application/vnd.github.full+json')

  const downloads = (data.assets ?? []).reduce((sum: number, a: any) => sum + (a.download_count ?? 0), 0)
  const flags = [
    data.prerelease ? pill('draft', 'dot', 'Pre-release') : '',
    data.draft ? pill('draft', 'dot', 'Draft') : '',
  ].filter(Boolean).join('')

  const body = `
    <div class="title">${pill('done', 'tag', data.tag_name)}${escapeHtml(data.name || data.tag_name)}</div>
    ${flags ? `<div class="head-row">${flags}</div>` : ''}
    ${metaLine([
      `${avatar(data.author?.avatar_url)}<b>${escapeHtml(data.author?.login ?? '')}</b>`,
      `${formatDate(data.published_at || data.created_at)} 发布`,
      data.assets?.length ? `${icon('file', 14)} ${data.assets.length} 个附件 · 下载 ${formatCount(downloads)} 次` : '',
    ])}
    <div class="md">${bodyHtml(data, meta)}</div>`
  return renderCard(env, `<div class="card">${repoHead(meta)}<div class="card-body">${body}</div></div>`)
}

async function renderCommit(env: GithubRenderEnv, meta: GithubMeta): Promise<Shot | null> {
  const api = request(env)
  const data = await api.json(`/repos/${meta.owner}/${meta.repo}/commits/${meta.sha}`)

  const message: string = data.commit?.message ?? ''
  const [subject, ...rest] = message.split('\n')
  const detail = rest.join('\n').trim()
  const author = data.author?.login || data.commit?.author?.name || ''

  const body = `
    <div class="title">${pill('done', 'commit', String(data.sha ?? '').slice(0, 7))}${escapeHtml(subject)}</div>
    ${metaLine([
      `${avatar(data.author?.avatar_url)}<b>${escapeHtml(author)}</b>`,
      `${formatDate(data.commit?.author?.date)} 提交`,
    ])}
    <div class="stats">
      <span class="item">${icon('file', 14)} ${data.files?.length ?? 0} 个文件</span>
      <span class="item"><span class="add">+${data.stats?.additions ?? 0}</span> <span class="del">-${data.stats?.deletions ?? 0}</span></span>
    </div>
    ${detail ? `<div class="md">${absolutize(renderMarkdown(truncate(detail, BODY_LIMIT)), meta)}</div>` : ''}`
  return renderCard(env, `<div class="card">${repoHead(meta)}<div class="card-body">${body}</div></div>`)
}

async function renderRepo(env: GithubRenderEnv, meta: GithubMeta): Promise<Shot | null> {
  const api = request(env)
  const data = await api.json(`/repos/${meta.owner}/${meta.repo}`)
  const rawReadme = await api.html(`/repos/${meta.owner}/${meta.repo}/readme`).catch(() => '')
  const readme = absolutize(rawReadme, meta, readmeDir(rawReadme))

  const stars = `<span class="item">${icon('star', 14)} ${formatCount(data.stargazers_count)}</span>`
  const forks = `<span class="item">${icon('fork', 14)} ${formatCount(data.forks_count)}</span>`
  const topics = (data.topics ?? []).slice(0, 8).map((t: string) => label(t, 'ddf4ff')).join('')

  const body = `
    <div class="title">${escapeHtml(data.full_name)}${data.archived ? ' <span class="num">(已归档)</span>' : ''}</div>
    ${data.description ? `<div class="meta" style="font-size:16px;color:#1f2328">${escapeHtml(data.description)}</div>` : ''}
    <div class="stats">
      ${stars}${forks}
      ${data.language ? `<span class="item">${icon('dot', 14)} ${escapeHtml(data.language)}</span>` : ''}
      ${data.license?.spdx_id && data.license.spdx_id !== 'NOASSERTION' ? `<span class="item">${escapeHtml(data.license.spdx_id)}</span>` : ''}
      <span class="item">${formatDate(data.pushed_at)} 更新</span>
    </div>
    ${topics ? `<div class="labels">${topics}</div>` : ''}
    ${readme ? `<div class="md">${readme}</div>` : ''}`
  return renderCard(
    env,
    `<div class="card">${repoHead(meta, `<span class="stats" style="margin:0">${stars}${forks}</span>`)}<div class="card-body">${body}</div></div>`,
  )
}

async function renderFile(env: GithubRenderEnv, meta: GithubMeta): Promise<Shot | null> {
  const api = request(env)
  const ref = meta.ref || 'HEAD'
  const path = meta.path || ''
  const encoded = path.split('/').map(encodeURIComponent).join('/')
  const data = await api
    .json(`/repos/${meta.owner}/${meta.repo}/contents/${encoded}?ref=${encodeURIComponent(ref)}`)
    .catch(() => null)
  if (!data || Array.isArray(data) || data.type !== 'file') return renderRepo(env, meta)

  let text = ''
  if (data.content && data.encoding === 'base64') {
    text = Buffer.from(data.content, 'base64').toString('utf-8')
  } else if (data.download_url) {
    text = await env.ctx.http.get<string>(data.download_url, {
      responseType: 'text',
      timeout: env.config.timeout,
      signal: env.signal,
    }).catch(() => '')
  }
  if (!text || text.includes('\0')) return renderRepo(env, meta)

  const all = text.replace(/\r\n?/g, '\n').split('\n')
  if (all.length > 1 && all[all.length - 1] === '') all.pop()
  const total = all.length

  let from = 1
  let to = Math.min(total, FILE_MAX_LINES)
  if (meta.lines) {
    from = Math.max(1, meta.lines[0] - FILE_CONTEXT_LINES)
    to = Math.min(total, meta.lines[1] + FILE_CONTEXT_LINES)
    if (to - from + 1 > FILE_MAX_LINES * 2) to = from + FILE_MAX_LINES * 2 - 1
  }
  const slice = all.slice(from - 1, to).join('\n')

  const fence = codeFence(slice)
  const md = `${fence}${fileLang(data.name || path)}\n${slice}\n${fence}`
  const rendered = await api.markdown(md).catch(() => '')
  const code = rendered || `<pre>${escapeHtml(slice)}</pre>`

  const name = data.name || path.split('/').pop() || path
  const dir = path.slice(0, path.length - name.length).replace(/\/$/, '')
  const range = to - from + 1 >= total ? `共 ${total} 行` : `第 ${from}-${to} 行 · 共 ${total} 行`

  const body = `
    <div class="title">${icon('file')} ${dir ? `<span class="num">${escapeHtml(dir)}/</span>` : ''}${escapeHtml(name)}</div>
    ${metaLine([`${icon('commit', 14)} ${escapeHtml(ref)}`, formatBytes(data.size), range])}
    <div class="md">${code}</div>`
  return renderCard(env, `<div class="card">${repoHead(meta)}<div class="card-body">${body}</div></div>`)
}

async function fetchContributions(env: GithubRenderEnv, login: string) {
  const html = await env.ctx.http.get<string>(
    `https://github.com/users/${encodeURIComponent(login)}/contributions`,
    {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/131.0.0.0' },
      responseType: 'text',
      timeout: env.config.timeout,
      signal: env.signal,
    },
  ).catch(() => '')
  if (!html) return null
  const total = html.match(/js-contribution-activity-description[^>]*>\s*([\d,]+)/)?.[1] ?? ''
  const days: { date: string; level: number }[] = []
  for (const m of html.matchAll(/<td[^>]*ContributionCalendar-day[^>]*>/g)) {
    const date = m[0].match(/data-date="([\d-]+)"/)?.[1]
    const level = m[0].match(/data-level="(\d)"/)?.[1]
    if (date && level !== undefined) days.push({ date, level: Number(level) })
  }
  if (days.length < 30) return null
  days.sort((a, b) => (a.date < b.date ? -1 : 1))
  return { total, days }
}

async function renderUser(env: GithubRenderEnv, meta: GithubMeta): Promise<Shot | null> {
  const api = request(env)
  const data = await api.json(`/users/${meta.owner}`)
  const isOrg = data.type === 'Organization'

  const readmeRepo = isOrg ? '.github' : meta.owner
  const rawReadme = await api.html(isOrg
    ? `/repos/${meta.owner}/.github/readme/profile`
    : `/repos/${meta.owner}/${meta.owner}/readme`).catch(() => '')
  const readme = absolutize(rawReadme, { ...meta, repo: readmeRepo }, readmeDir(rawReadme))

  let repoGrid = ''
  const found = await api.json(
    `/search/repositories?q=${encodeURIComponent(`user:${meta.owner}`)}&sort=stars&order=desc&per_page=6`,
  ).catch(() => null)
  const items = (found?.items ?? []).filter((r: any) => !env.blockedRules?.length || !matchRepoFilter(
    { owner: r.owner?.login ?? meta.owner, repo: r.name ?? '', kind: 'repo' },
    env.blockedRules,
  ))
  const cells = items.map((r: any) => `
    <div class="repo-cell">
      <div class="name">${escapeHtml(r.name)}</div>
      ${r.description ? `<div class="desc">${escapeHtml(r.description)}</div>` : ''}
      <div class="facts">
        ${r.language ? `<span>${langDot(r.language)}</span>` : ''}
        <span>${icon('star', 13)} ${formatCount(r.stargazers_count)}</span>
        ${r.forks_count ? `<span>${icon('fork', 13)} ${formatCount(r.forks_count)}</span>` : ''}
      </div>
    </div>`).join('')
  if (cells) {
    repoGrid = `<div class="repo-grid"><div class="repo-grid-title">${icon('repo', 16)} 热门仓库</div>${cells}</div>`
  }

  const joined = data.created_at ? `${String(data.created_at).slice(0, 7)} 加入` : ''
  const contrib = isOrg ? null : await fetchContributions(env, data.login).catch(() => null)

  const body = `
    <div class="user-head">
      ${avatar(data.avatar_url, 84)}
      <div>
        <div class="title">${escapeHtml(data.name || data.login)}</div>
        <div class="meta" style="margin-top:4px">@${escapeHtml(data.login)}${isOrg ? '<span class="sep">·</span>组织' : ''}</div>
      </div>
    </div>
    ${data.bio ? `<div class="meta" style="font-size:16px;color:#1f2328">${escapeHtml(data.bio)}</div>` : ''}
    <div class="stats">
      <span class="item">${icon('repo', 14)} ${data.public_repos} 个仓库</span>
      ${data.followers ? `<span class="item">${icon('person', 14)} ${formatCount(data.followers)} 关注者${isOrg ? '' : ` · 关注 ${data.following}`}</span>` : ''}
      ${data.company ? `<span class="item">${icon('organization', 14)} ${escapeHtml(data.company)}</span>` : ''}
      ${data.location ? `<span class="item">${escapeHtml(data.location)}</span>` : ''}
      ${data.blog ? `<span class="item">${escapeHtml(data.blog)}</span>` : ''}
      ${data.twitter_username ? `<span class="item">@${escapeHtml(data.twitter_username)} (X)</span>` : ''}
      ${joined ? `<span class="item">${joined}</span>` : ''}
    </div>
    ${contrib ? contribGraph(contrib) : ''}
    ${readme ? `<div class="md">${readme}</div>` : ''}${repoGrid}`
  const head = `<div class="card-head">${icon(isOrg ? 'organization' : 'person')}<span class="repo">GitHub ${isOrg ? '组织' : '用户'}</span></div>`
  return renderCard(env, `<div class="card">${head}<div class="card-body">${body}</div></div>`)
}

export async function captureGithubTarget(env: GithubRenderEnv, target: GithubTarget): Promise<Shot | null> {
  switch (target.meta.kind) {
    case 'issue': return renderIssue(env, target.meta)
    case 'pull': return renderPull(env, target.meta)
    case 'release': return renderRelease(env, target.meta)
    case 'commit': return renderCommit(env, target.meta)
    case 'user': return renderUser(env, target.meta)
    case 'file': return renderFile(env, target.meta)
    default: return renderRepo(env, target.meta)
  }
}
