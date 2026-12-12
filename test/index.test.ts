import { createHash } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Service } from '@luckylillia-dev/plugin-sdk'
import { createTestApp, type TestApp } from '@luckylillia-dev/plugin-sdk/testing'
import type { PuppeteerApi, Shot } from '@luckylillia-dev/plugin-puppeteer'
import * as plugin from '../src/index.js'

const PNG_BYTES = Buffer.from('fake-png-bytes-for-test')
const PNG_MD5 = createHash('md5').update(PNG_BYTES).digest('hex')

class FakePuppeteer extends Service implements Partial<PuppeteerApi> {
  readonly htmlCalls: string[] = []
  constructor(ctx: TestApp['ctx'], private readonly shot: Shot | null = { buffer: PNG_BYTES, width: 760, height: 900 }) {
    super(ctx, 'puppeteer')
  }
  async renderHtml(html: string): Promise<Shot | null> {
    this.htmlCalls.push(html)
    return this.shot
  }
}

let app: TestApp | undefined

afterEach(async () => {
  await app?.dispose()
  app = undefined
})

describe('github-preview plugin', () => {
  it('auto-previews repo links on plain bots, ignores quotes, and respects cooldown', async () => {
    app = await createTestApp()
    const fakePup = new FakePuppeteer(app.ctx)
    vi.spyOn(app.ctx.http, 'get').mockImplementation(async (url: string) => {
      if (url.endsWith('/repos/LLOneBot/LuckyLilliaBot')) {
        return {
          full_name: 'LLOneBot/LuckyLilliaBot',
          description: 'NTQQ Bot',
          stargazers_count: 1500,
          forks_count: 200,
          language: 'TypeScript',
          topics: ['qq', 'bot'],
          pushed_at: '2026-10-01T00:00:00Z',
        }
      }
      if (url.endsWith('/readme')) return '<div id="readme"><p>Hello README</p></div>'
      throw new Error(`unexpected GET ${url}`)
    })

    await app.ctx.plugin(plugin, { cooldown: 600 })
    const bot = app.bot({ platform: 'ntqq', selfId: '10001' })

    await bot.receive('看看 https://github.com/LLOneBot/LuckyLilliaBot', { guildId: 'g1', userId: 'u1' })
    await vi.waitFor(() => expect(bot.sent).toHaveLength(1))
    expect(bot.sent[0].content).toContain('<img ')
    expect(bot.sent[0].content).toContain('https://github.com/LLOneBot/LuckyLilliaBot')
    expect(fakePup.htmlCalls[0]).toContain('LLOneBot/LuckyLilliaBot')
    expect(fakePup.htmlCalls[0]).toContain('Hello README')

    // Same link within cooldown should be skipped
    await bot.receive('再发一次 https://github.com/LLOneBot/LuckyLilliaBot', { guildId: 'g1', userId: 'u2' })
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(bot.sent).toHaveLength(1)

    // Quoted message should be ignored even for a fresh repo
    await bot.receive('<quote id="1">https://github.com/torvalds/linux</quote>收到', { guildId: 'g1', userId: 'u2' })
    await new Promise(resolve => setTimeout(resolve, 30))
    expect(bot.sent).toHaveLength(1)

    // Manual command bypasses cooldown
    await bot.receive('/ghpreview https://github.com/LLOneBot/LuckyLilliaBot', { guildId: 'g1', userId: 'u1' })
    expect(bot.sent).toHaveLength(2)
  })

  it('uses QQ official Markdown media upload and cleans up temporary media', async () => {
    app = await createTestApp()
    new FakePuppeteer(app.ctx)

    vi.spyOn(app.ctx.http, 'get').mockImplementation(async (url: string) => {
      if (url.endsWith('/repos/foo/bar')) {
        return { full_name: 'foo/bar', stargazers_count: 10, forks_count: 1, pushed_at: '2026-10-01T00:00:00Z' }
      }
      return ''
    })
    vi.spyOn(app.ctx.http, 'request').mockResolvedValue({
      url: 'https://upload.qq.example/presigned',
      status: 200,
      statusText: 'OK',
      headers: new Headers({ etag: `"${PNG_MD5}"` }),
      data: '',
    })

    const prepareMediaImage = vi.fn(async () => ({
      upload_id: 'up-1',
      presigned_url: 'https://upload.qq.example/presigned',
    }))
    const completeMediaImage = vi.fn(async () => ({
      image_id: 'img-1',
      url: 'qqbot-media://image/v1/abc123',
    }))
    const deleteMediaImage = vi.fn(async () => ({}))

    await app.ctx.plugin(plugin, { cooldown: 0, linkText: '查看仓库' })
    const bot = app.bot({
      platform: 'qq',
      selfId: '1900001',
      features: ['message.markdown'],
      internal: { prepareMediaImage, completeMediaImage, deleteMediaImage },
    })

    await bot.receive('/github预览 https://github.com/foo/bar', { guildId: 'group-openid', userId: 'user-openid' })

    expect(prepareMediaImage).toHaveBeenCalledTimes(1)
    expect(completeMediaImage).toHaveBeenCalledWith({ upload_id: 'up-1', md5: PNG_MD5 })
    expect(deleteMediaImage).toHaveBeenCalledWith('img-1')
    expect(bot.sent).toHaveLength(1)
    expect(bot.sent[0].content).toBe(
      '<markdown>![预览 #760px #900px](qqbot-media://image/v1/abc123)\n\n[查看仓库](https://github.com/foo/bar)</markdown>',
    )
  })

  it('skips blocked repos on both auto-preview and manual command without calling GitHub API', async () => {
    app = await createTestApp()
    new FakePuppeteer(app.ctx)

    const httpGet = vi.spyOn(app.ctx.http, 'get').mockImplementation(async (url: string) => {
      if (url.endsWith('/repos/LLOneBot/LuckyLilliaBot')) {
        return { full_name: 'LLOneBot/LuckyLilliaBot', stargazers_count: 100, forks_count: 10, pushed_at: '2026-10-01T00:00:00Z' }
      }
      if (url.endsWith('/readme')) return ''
      throw new Error(`unexpected GET ${url}`)
    })

    await app.ctx.plugin(plugin, { cooldown: 0 })
    const bot = app.bot({ platform: 'ntqq', selfId: '10001' })

    // Auto-preview silently skips blocked repo and still previews allowed repo in same message
    await bot.receive(
      'https://github.com/Terminus2049/Terminus2049.github.io https://github.com/LLOneBot/LuckyLilliaBot',
      { guildId: 'g1', userId: 'u1' },
    )
    await vi.waitFor(() => expect(bot.sent).toHaveLength(1))
    expect(bot.sent[0].content).toContain('https://github.com/LLOneBot/LuckyLilliaBot')
    expect(httpGet).not.toHaveBeenCalledWith(expect.stringContaining('Terminus2049'), expect.anything())

    // Manual command refuses blocked repo cleanly without calling GitHub API
    await bot.receive('/ghpreview https://github.com/programthink/zhao', { guildId: 'g1', userId: 'u1' })
    expect(bot.sent).toHaveLength(2)
    expect(bot.sent[1].content).toBe('该仓库在过滤名单中，已跳过预览。')
    expect(httpGet).not.toHaveBeenCalledWith(expect.stringContaining('programthink'), expect.anything())
  })
})
