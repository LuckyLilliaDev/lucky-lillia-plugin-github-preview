import { describe, expect, it } from 'vitest'
import { DEFAULT_BLOCKED_REPOS, matchRepoFilter, parseRepoFilter } from '../src/filter.js'
import { parseGithubUrl } from '../src/github.js'

function isBlocked(url: string, raw = DEFAULT_BLOCKED_REPOS): boolean {
  const meta = parseGithubUrl(url)
  if (!meta) throw new Error(`Failed to parse URL: ${url}`)
  return Boolean(matchRepoFilter(meta, parseRepoFilter(raw)))
}

describe('repo filter rules', () => {
  it('supports owner/repo, owner/*, bare owner, */repo, globs, URLs, and comments', () => {
    const raw = `
      # comment line
      Foo/Bar # inline comment
      BlockedOrg/*
      BareOwner
      */SecretFork
      https://github.com/UrlOwner/UrlRepo/issues/99
      https://github.com/orgs/OrgFromUrl
      prefix-*/tool-*
    `
    expect(isBlocked('https://github.com/foo/bar', raw)).toBe(true)
    expect(isBlocked('https://github.com/FOO/BAR/issues/12', raw)).toBe(true)
    expect(isBlocked('https://github.com/foo', raw)).toBe(false)
    expect(isBlocked('https://github.com/foo/other', raw)).toBe(false)

    expect(isBlocked('https://github.com/BlockedOrg/anything', raw)).toBe(true)
    expect(isBlocked('https://github.com/BlockedOrg', raw)).toBe(true)
    expect(isBlocked('https://github.com/orgs/BlockedOrg', raw)).toBe(true)

    expect(isBlocked('https://github.com/BareOwner', raw)).toBe(true)
    expect(isBlocked('https://github.com/BareOwner/any-repo', raw)).toBe(true)

    expect(isBlocked('https://github.com/randomuser/secretfork', raw)).toBe(true)
    expect(isBlocked('https://github.com/randomuser/secretfork/pull/5', raw)).toBe(true)
    expect(isBlocked('https://github.com/secretfork', raw)).toBe(false)

    expect(isBlocked('https://github.com/UrlOwner/UrlRepo', raw)).toBe(true)
    expect(isBlocked('https://github.com/OrgFromUrl/repo1', raw)).toBe(true)
    expect(isBlocked('https://github.com/prefix-abc/tool-xyz', raw)).toBe(true)
    expect(isBlocked('https://github.com/prefix-abc/other', raw)).toBe(false)
  })

  it('blocks nothing when filter list is empty or commented out', () => {
    expect(isBlocked('https://github.com/programthink/zhao', '')).toBe(false)
    expect(isBlocked('https://github.com/programthink/zhao', '# programthink/*\n  ')).toBe(false)
  })

  it('default blocklist filters politically sensitive and archive repos while allowing normal repos', () => {
    const shouldBlock = [
      'https://github.com/programthink/zhao',
      'https://github.com/programthink/zhao/issues/1',
      'https://github.com/programthink',
      'https://github.com/programthink-mirrors/blog',
      'https://github.com/bannedbook/fanqiang',
      'https://github.com/Alvin9999/new-pac',
      'https://github.com/Terminus2049/Terminus2049.github.io',
      'https://github.com/2019ncovmemory/nCoVMemory',
      'https://github.com/someone/nCoVMemory',
      'https://github.com/cirosantilli/china-dictatorship',
      'https://github.com/someone/china-dictatorship',
      'https://github.com/China-Digital-Times-CDT/wepreserve',
      'https://github.com/banned-historical-archives/banned-historical-archives.github.io',
      'https://github.com/HyNetworks/OpenGFW',
      'https://github.com/greatfire/wiki',
    ]
    for (const url of shouldBlock) {
      expect(isBlocked(url), `expected blocked: ${url}`).toBe(true)
    }

    const shouldAllow = [
      'https://github.com/LLOneBot/LuckyLilliaBot',
      'https://github.com/torvalds/linux',
      'https://github.com/vuejs/core',
      'https://github.com/microsoft/vscode',
      'https://github.com/MetaCubeX/mihomo',
      'https://github.com/cirosantilli/ourbigbook',
    ]
    for (const url of shouldAllow) {
      expect(isBlocked(url), `expected allowed: ${url}`).toBe(false)
    }
  })
})
