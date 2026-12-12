import type { GithubMeta } from './github.js'

// Default GitHub repository filter list for mainland China chat platforms (e.g. QQ / WeChat).
// Covers politically sensitive repositories, censored-content archives, and censorship research repos.
//
// Syntax: one entry per line (supports `#` comments, `owner/repo`, `owner/*`, `owner`, `*/repo`,
// glob `*` wildcards, and full `github.com/...` URLs; case-insensitive).
export const DEFAULT_BLOCKED_REPOS = `# === 政治敏感 / 争议存档与审查研究 ===
programthink/*
programthink-mirrors/*
bannedbook/*
Alvin9999/*
China-Digital-Times-CDT/*
china-digital-times/*
chinadigitaltimes/*
Terminus2049/*
2049bbs/*
2047-name/*
2019ncovmemory/*
*/nCoVMemory
cirosantilli/china-dictatorship
*/china-dictatorship
greatfire/*
gfw-report/*
net4people/*
CitizenLab/*
banned-historical-archives/*
pincong/*
censorbib/*
HyNetworks/OpenGFW
apernet/OpenGFW
*/OpenGFW`

export interface RepoFilterRule {
  raw: string
  owner: RegExp
  repo: RegExp | null
  matchUser: boolean
}

function globToRegExp(pattern: string): RegExp {
  const collapsed = pattern.replace(/\*+/g, '*')
  const escaped = collapsed.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')
  return new RegExp(`^${escaped}$`, 'i')
}

function normalizeToken(raw: string): { owner: string; repo: string | null } | null {
  let text = raw.trim()
  if (!text) return null

  // Allow pasting full GitHub URLs (https://github.com/owner/repo/... or github.com/owner/repo)
  if (/^(?:https?:\/\/)?(?:www\.)?github\.com\//i.test(text)) {
    const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`
    try {
      const url = new URL(withScheme)
      const segs = url.pathname.split('/').filter(Boolean).map(s => decodeURIComponent(s))
      if (!segs.length) return null
      if (segs[0].toLowerCase() === 'orgs' && segs[1]) {
        return { owner: segs[1], repo: null }
      }
      const owner = segs[0]
      const repo = segs[1]?.replace(/\.git$/i, '') ?? null
      return { owner, repo }
    } catch {
      return null
    }
  }

  text = text.replace(/^\/+|\/+$/g, '')
  if (!text) return null

  const parts = text.split('/').filter(Boolean)
  if (!parts.length) return null

  const owner = parts[0]
  if (parts.length === 1) {
    return { owner, repo: null }
  }
  const repo = parts[1].replace(/\.git$/i, '')
  if (!repo) return { owner, repo: null }
  return { owner, repo }
}

export function parseRepoFilter(input: string | readonly string[] | undefined): RepoFilterRule[] {
  if (!input) return []
  const lines = typeof input === 'string' ? input.split(/\r?\n/) : input
  const rules: RepoFilterRule[] = []
  const seen = new Set<string>()

  for (const line of lines) {
    const cleaned = String(line).replace(/#.*$/, '').trim()
    if (!cleaned) continue
    for (const token of cleaned.split(/[\s,]+/)) {
      const parsed = normalizeToken(token)
      if (!parsed) continue
      const isWildcardRepo = parsed.repo === null || /^\*+$/.test(parsed.repo)
      const key = `${parsed.owner.toLowerCase()}/${isWildcardRepo ? '*' : parsed.repo!.toLowerCase()}`
      if (seen.has(key)) continue
      seen.add(key)

      rules.push({
        raw: key,
        owner: globToRegExp(parsed.owner),
        repo: isWildcardRepo ? null : globToRegExp(parsed.repo!),
        // `owner` or `owner/*` also blocks the owner/org profile page, while `owner/repo` and `*/repo` do not
        matchUser: isWildcardRepo,
      })
    }
  }

  return rules
}

export function matchRepoFilter(
  meta: Pick<GithubMeta, 'owner' | 'repo' | 'kind'>,
  rules: readonly RepoFilterRule[],
): RepoFilterRule | undefined {
  if (!rules.length) return undefined
  for (const rule of rules) {
    if (!rule.owner.test(meta.owner)) continue
    if (!meta.repo || meta.kind === 'user') {
      if (rule.matchUser) return rule
      continue
    }
    if (!rule.repo || rule.repo.test(meta.repo)) return rule
  }
  return undefined
}
