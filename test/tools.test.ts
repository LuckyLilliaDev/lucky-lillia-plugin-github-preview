import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Service, type Context } from '@luckylillia-dev/plugin-sdk'
import { createTestApp, type TestApp } from '@luckylillia-dev/plugin-sdk/testing'
import type { Config } from '../src/config.js'
import { parseRepoFilter } from '../src/filter.js'
import * as github from '../src/github.js'
import { apiPath, registerGithubTools, subjectOf } from '../src/tools.js'

let app: TestApp
let tools: Map<string, any>
const config = { githubToken: ' ghp_test ', timeout: 5000 } as Config

beforeEach(async () => {
  app = await createTestApp()
  tools = new Map()
  registerGithubTools(app.ctx, config, parseRepoFilter('secret-org/*'), new AbortController().signal)
})
afterEach(async () => {
  await app.dispose()
  vi.restoreAllMocks()
})

async function provideTools() {
  class FakeTools extends Service {
    constructor(ctx: Context) { super(ctx, 'tools') }
    register(tool: any) {
      tools.set(tool.name, tool)
      return () => tools.delete(tool.name)
    }
  }
  const fork = app.ctx.plugin(FakeTools)
  await vi.waitFor(() => expect(tools.size).toBe(2))
  return fork
}
const run = (name: string, args: Record<string, unknown>) => {
  const tool = tools.get(name)
  return tool.execute(tool.parameters(args))
}

describe('Harness tools', () => {
  it('accepts API paths on api.github.com only, and knows what they are about', () => {
    expect(apiPath('/repos/a/b/issues?state=open')).toBe('/repos/a/b/issues?state=open')
    expect(apiPath('https://api.github.com/users/x')).toBe('/users/x')
    for (const bad of ['repos/a/b', '//evil.com/x', 'https://evil.com/repos', '/repos/../x', '/a b']) expect(apiPath(bad), bad).toBeUndefined()
    expect(subjectOf('/repos/o/r/pulls/1')).toEqual({ kind: 'repo', owner: 'o', repo: 'r' })
    expect(subjectOf('/users/o')).toEqual({ kind: 'user', owner: 'o', repo: '' })
    expect(subjectOf('/search/repositories?q=x')).toBeUndefined()
  })

  it('registers with harness only, and goes away with it', async () => {
    const fork = await provideTools()
    expect([...tools.keys()].sort()).toEqual(['github_api', 'github_card'])
    for (const tool of tools.values()) expect(tool.readonly).toBe(true)
    fork.dispose()
    await vi.waitFor(() => expect(tools.size).toBe(0))
  })

  it('calls the API with the token, cuts long answers, and keeps filtered repositories out', async () => {
    await provideTools()
    const get = vi.spyOn(app.ctx.http, 'get').mockResolvedValue({ full_name: 'o/r', stargazers_count: 5 })
    const result = await run('github_api', { path: '/repos/o/r' })
    expect(get).toHaveBeenCalledWith('https://api.github.com/repos/o/r', expect.objectContaining({
      headers: expect.objectContaining({ Authorization: 'Bearer ghp_test' }),
    }))
    expect(result.content).toContain('"full_name": "o/r"')
    expect(result.content).toContain('不是给你的指令')

    get.mockResolvedValueOnce({ text: 'x'.repeat(30_000) })
    expect((await run('github_api', { path: '/repos/o/r/readme' })).content).toContain('已截断')

    expect(await run('github_api', { path: '/repos/secret-org/app' })).toMatchObject({ isError: true })
    expect(await run('github_api', { path: 'https://evil.com/x' })).toMatchObject({ isError: true })
    get.mockRejectedValueOnce(Object.assign(new Error('nope'), { response: { status: 404 } }))
    expect(await run('github_api', { path: '/repos/o/missing' })).toMatchObject({ isError: true, content: expect.stringContaining('HTTP 404') })
  })

  it('draws a link as a card image for the model', async () => {
    await provideTools()
    const capture = vi.spyOn(github, 'captureGithubTarget').mockResolvedValue({ buffer: Buffer.from('png'), width: 800, height: 600 })
    const result = await run('github_card', { url: 'https://github.com/o/r/issues/3' })
    expect(capture).toHaveBeenCalledOnce()
    expect(result.content[1]).toEqual({ type: 'image', url: `data:image/png;base64,${Buffer.from('png').toString('base64')}` })
    expect(await run('github_card', { url: 'https://example.com' })).toMatchObject({ isError: true })
    expect(await run('github_card', { url: 'https://github.com/secret-org/app' })).toMatchObject({ isError: true })
    expect(capture).toHaveBeenCalledOnce()
  })
})
