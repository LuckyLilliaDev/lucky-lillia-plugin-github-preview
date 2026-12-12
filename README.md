# @luckylillia-dev/plugin-github-preview

幸运莉莉娅（LuckyLillia）的 GitHub 链接卡片预览插件，依赖 `@luckylillia-dev/plugin-puppeteer`。

## 功能特性

- 自动识别聊天消息中的 GitHub 仓库、Issue、Pull Request、Release、Commit、代码文件与用户/组织主页链接，绘制卡片截图回复。
- 提供手动预览指令 `ghpreview <url>`（别名 `github预览`、`gh预览`）。
- 支持会话内冷却去重、仓库过滤黑名单（通配符匹配）与可选 GitHub Token 提升接口限额。
- 在支持 QQ Markdown 图片素材的平台优先发送带原始链接的 Markdown 图文，否则自动回退为普通图片消息。

## 开发

```sh
npm install
npm run check
npm test
npm run build
```
