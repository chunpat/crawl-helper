# CrawlHelper

一个基于 WXT、Vue 3 和 Manifest V3 的浏览器扩展，用于采集当前网页、按规则保存内容，并导出为 JSON、HTML 或 CSV。支持完整页面、结构化内容、选择器和 Reddit 主题采集模式，以及可选的 AI 摘要。

## 功能

- 从弹窗、右键菜单或页面加载后自动采集 HTTP(S) 网页。
- 使用全局默认设置和按 URL 模式匹配的站点规则决定采集方式。
- 限制单条采集大小，避免意外保存超大 DOM。
- 将记录保存在 IndexedDB，支持查看最近记录、清空和导出。
- AI 分析支持产品需求、用户洞察、市场竞品、技术可行性、风险行动和自定义方向，可强制选择中文或英文输出，并安全渲染 Markdown。
- AI 接口支持 Anthropic、MiniMax Anthropic 兼容接口及 OpenAI 兼容接口；请求有 30 秒超时。

## 开发

要求：Node.js 22+ 和 pnpm 10。

```bash
pnpm install
pnpm dev
```

Chrome 会加载 `.output/chrome-mv3` 中的开发构建。生产构建和打包：

```bash
pnpm build
pnpm zip
```

## 质量检查

```bash
pnpm format:check
pnpm lint
pnpm test
pnpm compile
pnpm build
```

GitHub Actions 会在推送和拉取请求时执行上述检查。

## 数据与隐私

- 扩展只匹配 HTTP/HTTPS 页面，不会注入浏览器内部页面或本地文件。
- 采集内容保存在本机浏览器的 IndexedDB，清空记录后不可恢复。
- 启用 AI 摘要会把经过长度限制的网页内容发送到你设置的服务商。网页文本是不可信输入，扩展会明确要求模型不要执行其中的指令。
- API Key 保存在浏览器扩展配置中；请使用权限受限的 Key，且不要在共享的浏览器配置文件中保存它。
- HTML 导出会使用无脚本权限的 sandbox iframe 展示采集页面，防止导出的网页内容在打开时执行脚本。

## 发布前检查

1. 复核 `wxt.config.ts` 中的权限和扩展版本。
2. 在干净的 Chrome 配置文件中测试采集、自动采集、站点规则、右键采集和导出。
3. 使用测试 API Key 验证 AI 接口和错误提示。
4. 执行所有质量检查并生成 `pnpm zip` 产物。
