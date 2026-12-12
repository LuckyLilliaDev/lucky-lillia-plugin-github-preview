import { describe, expect, it } from 'vitest'
import { absolutize, detectGithubTargets, parseGithubUrl } from '../src/github.js'

describe('parseGithubUrl & detectGithubTargets', () => {
  it('classifies repo, issue, pull, release, commit, file, and user links', () => {
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'repo',
    })
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot/issues/42')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'issue', number: 42,
    })
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot/pull/108')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'pull', number: 108,
    })
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot/releases/tag/pkg/v1.2.3')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'release', tag: 'pkg/v1.2.3',
    })
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot/releases/latest')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'release', tag: '',
    })
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot/commit/abcdef123456')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'commit', sha: 'abcdef123456',
    })
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot/blob/main/src/index.ts#L10-L25')).toEqual({
      owner: 'LLOneBot', repo: 'LuckyLilliaBot', kind: 'file', ref: 'main', path: 'src/index.ts', lines: [10, 25],
    })
    expect(parseGithubUrl('https://github.com/orgs/LuckyLilliaDev')).toEqual({
      owner: 'LuckyLilliaDev', repo: '', kind: 'user',
    })
    expect(parseGithubUrl('https://github.com/torvalds')).toEqual({
      owner: 'torvalds', repo: '', kind: 'user',
    })
  })

  it('skips reserved paths and .git clone URLs', () => {
    expect(parseGithubUrl('https://github.com/settings/tokens')).toBeNull()
    expect(parseGithubUrl('https://github.com/explore')).toBeNull()
    expect(parseGithubUrl('https://github.com/LLOneBot/LuckyLilliaBot.git')).toBeNull()
  })

  it('strips trailing punctuation and deduplicates targets', () => {
    const targets = detectGithubTargets(
      '看这个仓库 https://github.com/LLOneBot/LuckyLilliaBot，还有 https://github.com/LLOneBot/LuckyLilliaBot/tree/main。',
    )
    expect(targets).toHaveLength(1)
    expect(targets[0].url).toBe('https://github.com/LLOneBot/LuckyLilliaBot')
  })
})

describe('absolutize', () => {
  it('rewrites relative media src/srcset without touching literal text nodes', () => {
    const html = '<p>示例 src="./not-a-tag.png"</p><img alt="logo" src="./assets/logo.png"/><img src="/owner/repo/raw/main/a.png"/>'
    const out = absolutize(html, { owner: 'owner', repo: 'repo', kind: 'repo' }, 'docs/')
    expect(out).toContain('示例 src="./not-a-tag.png"')
    expect(out).toContain('src="https://raw.githubusercontent.com/owner/repo/HEAD/docs/assets/logo.png"')
    expect(out).toContain('src="https://github.com/owner/repo/raw/main/a.png"')
  })
})
