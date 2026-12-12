import { escapeHtml } from './markdown.js'

export const OCTICONS = {
  repo: 'M2 2.5A2.5 2.5 0 0 1 4.5 0h8.75a.75.75 0 0 1 .75.75v12.5a.75.75 0 0 1-.75.75h-2.5a.75.75 0 0 1 0-1.5h1.75v-2h-8a1 1 0 0 0-.714 1.7.75.75 0 1 1-1.072 1.05A2.495 2.495 0 0 1 2 11.5Zm10.5-1h-8a1 1 0 0 0-1 1v6.708A2.486 2.486 0 0 1 4.5 9h8ZM5 12.25a.25.25 0 0 1 .25-.25h3.5a.25.25 0 0 1 .25.25v3.25a.25.25 0 0 1-.4.2l-1.45-1.087a.249.249 0 0 0-.3 0L5.4 15.7a.25.25 0 0 1-.4-.2Z',
  issueOpened: 'M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3ZM8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0ZM1.5 8a6.5 6.5 0 1 0 13 0 6.5 6.5 0 0 0-13 0Z',
  issueClosed: 'M11.28 6.78a.75.75 0 0 0-1.06-1.06L7.25 8.69 5.78 7.22a.75.75 0 0 0-1.06 1.06l2 2a.75.75 0 0 0 1.06 0l3.5-3.5ZM16 8A8 8 0 1 1 0 8a8 8 0 0 1 16 0Zm-1.5 0a6.5 6.5 0 1 0-13 0 6.5 6.5 0 0 0 13 0Z',
  skip: 'M8 16A8 8 0 1 0 8 0a8 8 0 0 0 0 16ZM3.28 4.34l8.38 8.38a6.5 6.5 0 0 1-8.38-8.38Zm1.06-1.06a6.5 6.5 0 0 1 8.38 8.38Z',
  pullRequest: 'M1.5 3.25a2.25 2.25 0 1 1 3 2.122v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.25 2.25 0 0 1 1.5 3.25Zm5.677-.177L9.573.677A.25.25 0 0 1 10 .854V2.5h1A2.5 2.5 0 0 1 13.5 5v5.628a2.251 2.251 0 1 1-1.5 0V5a1 1 0 0 0-1-1h-1v1.646a.25.25 0 0 1-.427.177L7.177 3.427a.25.25 0 0 1 0-.354ZM3.75 2.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 9.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm8.25.75a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0Z',
  merged: 'M5.45 5.154A4.25 4.25 0 0 0 9.25 7.5h1.378a2.251 2.251 0 1 1 0 1.5H9.25A5.734 5.734 0 0 1 5 7.123v3.505a2.25 2.25 0 1 1-1.5 0v-5.25a2.25 2.25 0 1 1 1.95.276ZM4.25 13.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm8.5-4.5a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z',
  draft: 'M3.25 1A2.25 2.25 0 0 1 4 5.372v5.256a2.251 2.251 0 1 1-1.5 0V5.372A2.251 2.251 0 0 1 3.25 1Zm9.5 14a2.25 2.25 0 1 1 0-4.5 2.25 2.25 0 0 1 0 4.5ZM2.5 3.25a.75.75 0 1 0 1.5 0 .75.75 0 0 0-1.5 0ZM3.25 12a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm9.5 0a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0-7.5a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Zm0 3.75a.75.75 0 1 0 0 1.5.75.75 0 0 0 0-1.5Z',
  tag: 'M1 7.775V2.75C1 1.784 1.784 1 2.75 1h5.025c.464 0 .91.184 1.238.513l6.25 6.25a1.75 1.75 0 0 1 0 2.474l-5.026 5.026a1.75 1.75 0 0 1-2.474 0l-6.25-6.25A1.752 1.752 0 0 1 1 7.775Zm1.5 0c0 .066.026.13.073.177l6.25 6.25a.25.25 0 0 0 .354 0l5.025-5.025a.25.25 0 0 0 0-.354l-6.25-6.25a.25.25 0 0 0-.177-.073H2.75a.25.25 0 0 0-.25.25ZM6 5a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z',
  commit: 'M11.93 8.5a4.002 4.002 0 0 1-7.86 0H.75a.75.75 0 0 1 0-1.5h3.32a4.002 4.002 0 0 1 7.86 0h3.32a.75.75 0 0 1 0 1.5Zm-1.43-.75a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
  star: 'M8 .25a.75.75 0 0 1 .673.418l1.882 3.815 4.21.612a.75.75 0 0 1 .416 1.279l-3.046 2.97.719 4.192a.751.751 0 0 1-1.088.791L8 12.347l-3.766 1.98a.75.75 0 0 1-1.088-.79l.72-4.194L.818 6.374a.75.75 0 0 1 .416-1.28l4.21-.611L7.327.668A.75.75 0 0 1 8 .25Z',
  fork: 'M5 5.372v.878c0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75v-.878a2.25 2.25 0 1 1 1.5 0v.878a2.25 2.25 0 0 1-2.25 2.25h-1.5v2.128a2.251 2.251 0 1 1-1.5 0V8.5h-1.5A2.25 2.25 0 0 1 3.5 6.25v-.878a2.25 2.25 0 1 1 1.5 0ZM5 3.25a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Zm6.75.75a.75.75 0 1 0 0-1.5.75.75 0 0 0 0 1.5Zm-3 8.75a.75.75 0 1 0-1.5 0 .75.75 0 0 0 1.5 0Z',
  comment: 'M1 2.75C1 1.784 1.784 1 2.75 1h10.5c.966 0 1.75.784 1.75 1.75v7.5A1.75 1.75 0 0 1 13.25 12H9.06l-2.573 2.573A1.458 1.458 0 0 1 4 13.543V12H2.75A1.75 1.75 0 0 1 1 10.25Z',
  file: 'M2 1.75C2 .784 2.784 0 3.75 0h6.586c.464 0 .909.184 1.237.513l2.914 2.914c.329.328.513.773.513 1.237v9.586A1.75 1.75 0 0 1 13.25 16h-9.5A1.75 1.75 0 0 1 2 14.25Zm8.75-.25v2.75c0 .138.112.25.25.25h2.75Z',
  dot: 'M8 4a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z',
  person: 'M10.561 8.073a6.005 6.005 0 0 1 3.432 5.142.75.75 0 1 1-1.498.07 4.5 4.5 0 0 0-8.99 0 .75.75 0 0 1-1.498-.07 6.004 6.004 0 0 1 3.431-5.142 3.999 3.999 0 1 1 5.123 0ZM10.5 5a2.5 2.5 0 1 0-5 0 2.5 2.5 0 0 0 5 0Z',
  organization: 'M1.75 16A1.75 1.75 0 0 1 0 14.25V1.75C0 .784.784 0 1.75 0h8.5C11.216 0 12 .784 12 1.75v12.5c0 .085-.006.168-.018.25h2.268a.25.25 0 0 0 .25-.25V8.285a.25.25 0 0 0-.111-.208l-1.055-.703a.749.749 0 1 1 .832-1.248l1.055.703c.487.325.779.871.779 1.456v5.965A1.75 1.75 0 0 1 14.25 16h-3.5a.766.766 0 0 1-.197-.026c-.099.017-.2.026-.303.026h-3a.75.75 0 0 1-.75-.75V14h-1v1.25a.75.75 0 0 1-.75.75Zm-.25-1.75c0 .138.112.25.25.25H4v-1.25a.75.75 0 0 1 .75-.75h2.5a.75.75 0 0 1 .75.75v1.25h2.25a.25.25 0 0 0 .25-.25V1.75a.25.25 0 0 0-.25-.25h-8.5a.25.25 0 0 0-.25.25ZM3.75 6h.5a.75.75 0 0 1 0 1.5h-.5a.75.75 0 0 1 0-1.5ZM3 3.75A.75.75 0 0 1 3.75 3h.5a.75.75 0 0 1 0 1.5h-.5A.75.75 0 0 1 3 3.75Zm4 3A.75.75 0 0 1 7.75 6h.5a.75.75 0 0 1 0 1.5h-.5A.75.75 0 0 1 7 6.75ZM7.75 3h.5a.75.75 0 0 1 0 1.5h-.5a.75.75 0 0 1 0-1.5ZM3 9.75A.75.75 0 0 1 3.75 9h.5a.75.75 0 0 1 0 1.5h-.5A.75.75 0 0 1 3 9.75ZM7.75 9h.5a.75.75 0 0 1 0 1.5h-.5a.75.75 0 0 1 0-1.5Z',
} as const

export type IconName = keyof typeof OCTICONS
export type StateTone = 'open' | 'merged' | 'closed' | 'draft' | 'done'

export function icon(name: IconName, size = 16, cls = ''): string {
  return `<svg class="octicon ${cls}" viewBox="0 0 16 16" width="${size}" height="${size}" fill="currentColor" aria-hidden="true"><path d="${OCTICONS[name]}"/></svg>`
}

export function pill(tone: StateTone, name: IconName, text: string): string {
  return `<span class="pill ${tone}">${icon(name, 16)}${escapeHtml(text)}</span>`
}

export function avatar(url: string, size = 22): string {
  if (!url) return ''
  return `<img class="avatar" width="${size}" height="${size}" src="${escapeHtml(url)}" referrerpolicy="no-referrer"/>`
}

export function label(name: string, color: string): string {
  const hex = (color || '888888').replace(/^#/, '')
  const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) || 0)
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255
  const fg = luminance > 0.6 ? '#1f2328' : '#ffffff'
  return `<span class="label" style="background:#${hex};color:${fg}">${escapeHtml(name)}</span>`
}

const LANG_COLORS: Record<string, string> = {
  'JavaScript': '#f1e05a', 'TypeScript': '#3178c6', 'Python': '#3572A5', 'Java': '#b07219',
  'C': '#555555', 'C++': '#f34b7d', 'C#': '#178600', 'Go': '#00ADD8', 'Rust': '#dea584',
  'Ruby': '#701516', 'PHP': '#4F5D95', 'Kotlin': '#A97BFF', 'Swift': '#F05138',
  'Dart': '#00B4AB', 'Vue': '#41b883', 'HTML': '#e34c26', 'CSS': '#663399',
  'Shell': '#89e051', 'Lua': '#000080', 'Objective-C': '#438eff', 'Scala': '#c22d40',
  'Haskell': '#5e5086', 'Elixir': '#6e4a7e', 'Zig': '#ec915c', 'Assembly': '#6E4C13',
  'Jupyter Notebook': '#DA5B0B', 'Svelte': '#ff3e00', 'Dockerfile': '#384d54',
  'Makefile': '#427819', 'PowerShell': '#012456', 'Perl': '#0298c3', 'R': '#198CE7',
  'Julia': '#a270ba', 'MATLAB': '#e16737', 'Vim Script': '#199f4b', 'OCaml': '#ef7a08',
  'Erlang': '#B83998', 'Groovy': '#4298b8', 'TeX': '#3D6117', 'Solidity': '#AA6746',
}

export function langDot(language: string): string {
  if (!language) return ''
  const color = LANG_COLORS[language] ?? '#8b949e'
  return `<span class="lang-dot" style="background:${color}"></span>${escapeHtml(language)}`
}

export function formatDate(iso: string): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export function formatCount(n: number): string {
  if (!n && n !== 0) return '0'
  if (n >= 10_000) return `${(n / 1000).toFixed(0)}k`
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`
  return String(n)
}

const STYLE = `
* { margin: 0; padding: 0; box-sizing: border-box; }
body {
  background: #fff;
  font-family: -apple-system, "Segoe UI", "Microsoft YaHei", "PingFang SC", "Noto Sans SC", "Helvetica Neue", sans-serif;
  color: #1f2328;
  -webkit-font-smoothing: antialiased;
}
.card { background: #fff; border: 1px solid #d1d9e0; border-radius: 12px; overflow: hidden; }
.card-head {
  display: flex; align-items: center; gap: 8px;
  padding: 13px 20px; border-bottom: 1px solid #d1d9e0;
  background: #f6f8fa; font-size: 15px; color: #59636e;
}
.card-head .repo { color: #0969da; font-weight: 600; }
.card-head .spacer { margin-left: auto; }
.card-body { padding: 20px 24px 24px; }

.octicon { vertical-align: text-bottom; flex-shrink: 0; }
.pill {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 5px 13px; border-radius: 2em; font-size: 14px; font-weight: 500;
  color: #fff; white-space: nowrap;
}
.pill.open { background: #1f883d; }
.pill.merged, .pill.done { background: #8250df; }
.pill.closed { background: #cf222e; }
.pill.draft { background: #59636e; }

.title { font-size: 26px; font-weight: 600; line-height: 1.4; letter-spacing: -0.2px; }
.title .num { color: #59636e; font-weight: 400; }
.title .pill { vertical-align: middle; position: relative; top: -3px; margin-right: 10px; font-size: 13.5px; padding: 4px 12px; }
.head-row { display: flex; align-items: center; gap: 12px; margin: 10px 0 2px; flex-wrap: wrap; }

.meta { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; margin-top: 14px; font-size: 14px; color: #59636e; }
.meta b { color: #1f2328; font-weight: 600; }
.meta .sep { color: #d1d9e0; }
.avatar { border-radius: 50%; background: #eaeef2; }

.labels { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 14px; }
.label { border-radius: 2em; padding: 3px 11px; font-size: 12.5px; font-weight: 500; line-height: 1.4; }

.stats { display: flex; flex-wrap: wrap; gap: 18px; margin-top: 14px; font-size: 14px; color: #59636e; }
.stats .item { display: flex; align-items: center; gap: 6px; }
.add { color: #1a7f37; font-weight: 600; }
.del { color: #cf222e; font-weight: 600; }
.branch {
  display: inline-block; max-width: 300px; overflow: hidden; text-overflow: ellipsis;
  white-space: nowrap; vertical-align: bottom;
  font-family: ui-monospace, "SFMono-Regular", Consolas, monospace; font-size: 13px;
  background: #eff2f5; border-radius: 6px; padding: 2px 7px; color: #1f2328;
}

.md {
  margin-top: 18px; padding-top: 18px; border-top: 1px solid #d1d9e0;
  font-size: 15.5px; line-height: 1.62; color: #1f2328; word-break: break-word;
}
.md > :first-child { margin-top: 0 !important; }
.md p { margin: 10px 0; }
.md h1, .md h2, .md h3, .md h4, .md h5, .md h6 { margin: 18px 0 10px; font-weight: 600; line-height: 1.3; }
.md h1 { font-size: 22px; padding-bottom: 6px; border-bottom: 1px solid #d1d9e0; }
.md h2 { font-size: 19px; padding-bottom: 6px; border-bottom: 1px solid #d1d9e0; }
.md h3 { font-size: 17px; }
.md h4, .md h5, .md h6 { font-size: 15.5px; }
.md ul, .md ol { margin: 10px 0; padding-left: 26px; }
.md li { margin: 4px 0; }
.md li.task { list-style: none; margin-left: -20px; }
.md a { color: #0969da; text-decoration: none; }
.md code {
  font-family: ui-monospace, "SFMono-Regular", Consolas, monospace; font-size: 85%;
  background: #eff2f5; border-radius: 6px; padding: 0.2em 0.4em;
}
.md pre {
  background: #f6f8fa; border-radius: 8px; padding: 14px 16px; margin: 12px 0; overflow: hidden;
  font-family: ui-monospace, "SFMono-Regular", Consolas, monospace;
  font-size: 13.5px; line-height: 1.5;
  white-space: pre-wrap; overflow-wrap: anywhere;
}
.md pre code { background: none; padding: 0; font-size: inherit; }
.md blockquote { border-left: 3px solid #d1d9e0; padding-left: 14px; margin: 10px 0; color: #59636e; }
.md hr { border: 0; border-top: 1px solid #d1d9e0; margin: 18px 0; }
.md img { max-width: 100%; border-radius: 6px; vertical-align: middle; }
.md table { border-collapse: collapse; margin: 12px 0; font-size: 14px; width: 100%; }
.md th, .md td { border: 1px solid #d1d9e0; padding: 6px 12px; text-align: left; }
.md th { background: #f6f8fa; font-weight: 600; }
.md del { color: #59636e; }
.empty { color: #59636e; font-style: italic; }

.md .anchor { display: none; }
.md .markdown-heading { display: block; }
.md .markdown-body, .md .md { margin: 0; padding: 0; border: 0; font-size: inherit; }
.md .highlight { background: #f6f8fa; border-radius: 8px; margin: 12px 0; }
.md .highlight pre { margin: 0; background: none; }
.md .pl-c { color: #6e7781; }
.md .pl-k { color: #cf222e; }
.md .pl-s, .md .pl-pds, .md .pl-sr { color: #0a3069; }
.md .pl-c1, .md .pl-s .pl-v { color: #0550ae; }
.md .pl-e, .md .pl-en { color: #8250df; }
.md .pl-ent { color: #116329; }
.md .pl-v, .md .pl-smw { color: #953800; }
.md .pl-smi, .md .pl-s .pl-s1 { color: #1f2328; }
.md .contains-task-list { list-style: none; padding-left: 4px; }
.md li .contains-task-list { padding-left: 26px; }
.md .task-list-item-checkbox { margin-right: 6px; vertical-align: -1px; }
.md .octicon { display: none; }
.md details { margin: 10px 0; }
.md summary { cursor: default; font-weight: 600; }
.md .notice, .md .flash { padding: 10px 14px; border-radius: 8px; background: #ddf4ff; }

.user-head { display: flex; align-items: center; gap: 18px; }
.user-head .avatar { border: 1px solid #d1d9e0; }

.repo-grid {
  display: grid; grid-template-columns: 1fr 1fr; gap: 12px;
  margin-top: 18px; padding-top: 16px; border-top: 1px solid #d1d9e0;
}
.repo-grid-title { grid-column: 1 / -1; display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 600; }
.repo-cell {
  border: 1px solid #d1d9e0; border-radius: 8px; padding: 12px 14px;
  display: flex; flex-direction: column; gap: 6px;
}
.repo-cell .name { color: #0969da; font-weight: 600; font-size: 15px; word-break: break-all; }
.repo-cell .desc {
  color: #59636e; font-size: 13px; line-height: 1.5; flex: 1;
  display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden;
}
.repo-cell .facts { display: flex; gap: 14px; align-items: center; font-size: 12.5px; color: #59636e; }
.lang-dot { display: inline-block; width: 10px; height: 10px; border-radius: 50%; margin-right: 5px; vertical-align: -1px; }

.contrib { margin-top: 18px; padding-top: 16px; border-top: 1px solid #d1d9e0; }
.contrib-title { display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 600; margin-bottom: 10px; }
.contrib-months { position: relative; height: 16px; font-size: 11px; color: #59636e; }
.contrib-months span { position: absolute; top: 0; }
.contrib-grid {
  display: grid; grid-auto-flow: column;
  grid-template-rows: repeat(7, 10px); grid-auto-columns: 10px; gap: 3px;
}
.contrib-grid i, .contrib-legend i {
  width: 10px; height: 10px; border-radius: 2px; display: inline-block;
  outline: 1px solid rgba(27, 31, 35, 0.06); outline-offset: -1px;
}
.contrib-legend { display: flex; align-items: center; gap: 3px; justify-content: flex-end; margin-top: 8px; font-size: 11px; color: #59636e; }
.contrib-legend i:first-of-type { margin-left: 4px; }

.comments { margin-top: 18px; border-top: 1px solid #d1d9e0; padding-top: 16px; }
.comments-title { display: flex; align-items: center; gap: 7px; font-size: 15px; font-weight: 600; margin-bottom: 12px; }
.comment { border: 1px solid #d1d9e0; border-radius: 8px; margin-bottom: 12px; overflow: hidden; }
.comment-head {
  display: flex; align-items: center; gap: 8px;
  padding: 8px 14px; background: #f6f8fa; border-bottom: 1px solid #d1d9e0;
  font-size: 13.5px; color: #59636e;
}
.comment-head b { color: #1f2328; }
.comment .md { margin: 0; padding: 12px 14px; border-top: 0; font-size: 14.5px; max-height: 340px; overflow: hidden; }
.comments-gap { text-align: center; color: #59636e; font-size: 13.5px; margin: 4px 0 14px; }
.comments-gap::before, .comments-gap::after { content: " ····· "; color: #d1d9e0; }
`

export function cardPage(width: number, body: string): string {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${STYLE}
.card { width: ${width}px; }
body { padding: 0; width: ${width}px; }
</style></head><body>${body}</body></html>`
}
