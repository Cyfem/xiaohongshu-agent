# 小红书智能分析助手

Electron + React + TypeScript 桌面应用，通过真实小红书读取工具与方舟 Coding Plan Agent 完成笔记检索、详情读取和精选结果整理。

## 能力

- 方舟 Coding Plan Chat Agent，默认使用 `https://ark.cn-beijing.volces.com/api/coding/v3` 与 `doubao-seed-2-0-pro-260215`
- 小红书扫码登录、状态检查、退出、首页列表、搜索、详情、作者主页和当前账户主页
- Agent 主动维护右侧精选笔记与图片，工作流实时显示模型输出和工具调用状态
- 串行任务队列；任务执行期间锁定模型配置，新增消息继承当前任务配置
- 本地恢复工作台、任务队列和完成后的 Agent 上下文；中断任务重启后自动重试
- API Key 与小红书 cookies 优先使用 Electron `safeStorage` 加密保存

详情读取只返回页面初始显示的评论，不会继续加载评论或展开回复。当前版本不提供发布、点赞、收藏或评论写操作。

## 开发

```bash
npm install
npm run dev
```

请在左侧配置区填写可用于方舟 Coding Plan 的 API Key。浏览器中的 Vite 预览仅用于查看界面，真实工具在 Electron 主进程中运行。

## 验证

```bash
npm test
npm run lint
npm run build
```
