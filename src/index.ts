import type { Context, Session } from '@luckylillia-dev/plugin-sdk'
import type {} from '@luckylillia-dev/plugin-puppeteer'
import { Config } from './config.js'
import { matchRepoFilter, parseRepoFilter } from './filter.js'
import { captureGithubTarget, detectGithubTargets, type GithubTarget } from './github.js'
import { extractMessageText } from './message.js'
import { sendPreviewShot } from './sender.js'
import { registerGithubTools } from './tools.js'

export { Config }
export { DEFAULT_BLOCKED_REPOS, matchRepoFilter, parseRepoFilter } from './filter.js'
export { absolutize, detectGithubTargets, parseGithubUrl } from './github.js'
export const name = 'github-preview'
export const inject = ['bots', 'commands', 'http', 'puppeteer']

const MAX_HISTORY = 5000

export function apply(ctx: Context, config: Config): void {
  const logger = ctx.logger(name)
  const blockedRules = parseRepoFilter(config.blockedRepos)
  const controller = new AbortController()
  const { signal } = controller
  const history = new Map<string, number>()
  const inFlight = new Set<string>()
  const tasks = new Set<Promise<void>>()

  // AI tools for the Harness plugin, when it is installed
  registerGithubTools(ctx, config, blockedRules, signal)

  ctx.effect(() => async () => {
    controller.abort()
    history.clear()
    inFlight.clear()
    await Promise.allSettled([...tasks])
    tasks.clear()
  })

  function cacheKey(session: Session, target: GithubTarget): string {
    return JSON.stringify([session.bot.sid, session.isDirect, session.channelId ?? session.userId ?? '', target.key])
  }

  function pruneHistory(now: number): void {
    const ttl = config.cooldown * 1000
    if (ttl <= 0) {
      history.clear()
      return
    }
    for (const [key, timestamp] of history) {
      if (now - timestamp >= ttl) history.delete(key)
    }
  }

  function isCoolingDown(key: string): boolean {
    if (config.cooldown <= 0) return false
    const now = Date.now()
    pruneHistory(now)
    return history.has(key)
  }

  function recordCooldown(key: string): void {
    if (config.cooldown <= 0) return
    history.delete(key)
    history.set(key, Date.now())
    if (history.size > MAX_HISTORY) {
      const oldest = history.keys().next().value
      if (oldest !== undefined) history.delete(oldest)
    }
  }

  async function preview(session: Session, target: GithubTarget, bypassCooldown: boolean): Promise<boolean> {
    if (matchRepoFilter(target.meta, blockedRules)) return false
    const key = cacheKey(session, target)
    if (inFlight.has(key)) return true
    if (!bypassCooldown && isCoolingDown(key)) return false

    inFlight.add(key)
    try {
      const shot = await captureGithubTarget({ ctx, config, signal, blockedRules }, target)
      if (!shot || signal.aborted) {
        logger.debug('未能生成 GitHub 预览：%s', target.url)
        return false
      }
      await sendPreviewShot(ctx, session, target.url, config.linkText, shot, {
        prefix: `github_${target.kind}`,
        loggerName: name,
        signal,
      })
      recordCooldown(key)
      return true
    } finally {
      inFlight.delete(key)
    }
  }

  ctx.on('bot/message', async (session, next) => {
    if (config.autoPreview && session.channelId && session.userId !== session.selfId) {
      const text = extractMessageText(session)
      if (/github\.com\//i.test(text)) {
        const targets: GithubTarget[] = []
        for (const target of detectGithubTargets(text)) {
          if (targets.length >= config.maxPerMessage) break
          const matched = matchRepoFilter(target.meta, blockedRules)
          if (matched) {
            logger.debug('跳过已过滤的 GitHub 链接 %s（命中规则：%s）', target.url, matched.raw)
            continue
          }
          const key = cacheKey(session, target)
          if (!inFlight.has(key) && !isCoolingDown(key)) targets.push(target)
        }
        if (targets.length) {
          const job = (async () => {
            for (const target of targets) {
              if (signal.aborted) break
              await preview(session, target, false).catch(error => {
                if (!signal.aborted) logger.warn('自动预览 GitHub 链接失败 %s：%o', target.url, error)
              })
            }
          })()
          tasks.add(job)
          void job.finally(() => tasks.delete(job))
        }
      }
    }
    return next()
  })

  ctx.command('ghpreview <url:text>', '预览 GitHub 链接（仓库 / Issue / PR / Release / Commit / 文件 / 用户）')
    .alias('github预览', 'gh预览')
    .action(async ({ session }, url: string) => {
      if (!url?.trim()) return '请在指令后附上 GitHub 链接。'
      const targets = detectGithubTargets(url)
      if (!targets.length) return '没有识别到支持的 GitHub 链接。'
      const target = targets[0]
      const matched = matchRepoFilter(target.meta, blockedRules)
      if (matched) {
        logger.debug('跳过手动预览已过滤的 GitHub 链接 %s（命中规则：%s）', target.url, matched.raw)
        return '该仓库在过滤名单中，已跳过预览。'
      }
      const ok = await preview(session, target, true).catch(error => {
        if (!signal.aborted) logger.warn('手动预览 GitHub 链接失败 %s：%o', target.url, error)
        return false
      })
      if (!ok) return 'GitHub 预览生成失败，可能是仓库不存在、接口限流或网络异常。'
    })
}
