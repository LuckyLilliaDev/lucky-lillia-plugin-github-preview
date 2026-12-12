import { Schema } from '@luckylillia-dev/plugin-sdk'
import { DEFAULT_BLOCKED_REPOS } from './filter.js'

export interface Config {
  autoPreview: boolean
  cooldown: number
  maxPerMessage: number
  blockedRepos: string
  linkText: string
  githubToken: string
  maxComments: number
  cardWidth: number
  maxHeight: number
  scale: number
  maxBytes: number
  timeout: number
}

export const Config: Schema<Config> = Schema.object({
  autoPreview: Schema.boolean().default(true).description('自动识别消息中的 GitHub 链接并发送预览'),
  cooldown: Schema.number().min(0).max(86_400).default(600).description(
    '同一链接在同一会话内的冷却时间（秒）；该时间内重复出现不再自动预览，0 表示关闭',
  ),
  maxPerMessage: Schema.natural().min(1).max(5).default(2).description('单条消息最多自动预览的 GitHub 链接数'),
  blockedRepos: Schema.string().role('textarea', { rows: [8, 16] }).default(DEFAULT_BLOCKED_REPOS).description(
    '过滤仓库名单（每行一条，支持 # 注释、owner/repo、owner/*、*/repo、* 通配符或完整 GitHub 链接，不区分大小写）；命中后自动和手动预览都会跳过',
  ),
  linkText: Schema.string().default('原始链接').description('Markdown 预览下方超链接的显示文字'),
  githubToken: Schema.string().role('secret').default('').description(
    'GitHub Personal Access Token；留空也能用（匿名限额 60 次/小时），填写只读 public token 可大幅提高限额',
  ),
  maxComments: Schema.natural().min(0).max(30).default(6).description(
    'Issue 卡片附带的评论条数上限（0 关闭）；超出时保留最早和最新各一半，折叠中间部分',
  ),
  cardWidth: Schema.natural().min(480).max(1200).default(760).description('卡片渲染宽度（px）'),
  maxHeight: Schema.natural().min(0).max(20_000).default(6000).description(
    '截图最大高度（px），超出部分截断并添加底部渐隐；0 表示不限制（受 20000px 兜底约束）',
  ),
  scale: Schema.number().min(1).max(3).step(0.5).default(2).description('截图清晰度倍率（2 为高清）'),
  maxBytes: Schema.natural().min(0).max(10_240).default(1024).description(
    '出图体积预算（KB）；超出时先降倍率再裁高度，避免大图拉取超时，0 表示不限制',
  ),
  timeout: Schema.natural().role('ms').min(3_000).max(120_000).default(30_000).description('API 请求与卡片渲染超时'),
})
