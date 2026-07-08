# xiaohongshu-agent 项目总览

## 仓库概况

`xiaohongshu-agent` 是一个单项目仓库，提供 Electron + React + TypeScript 桌面应用。应用面向小红书内容分析场景：用户在桌面工作台输入分析需求后，Electron 主进程运行 OpenAI 兼容 Chat Agent，通过真实小红书读取工具检索笔记、读取详情并维护右侧精选笔记和图片结果。

总体技术构成：

- 渲染层：Vite、React 18、TypeScript、CSS Modules + 原生 CSS nesting、Radix UI、lucide-react。
- 桌面层：Electron 30、`vite-plugin-electron/simple`、Electron `safeStorage`。
- Agent 层：`@ruixutong.manee/agent-framework`、OpenAI 兼容 Chat Model，默认使用 `https://ark.cn-beijing.volces.com/api/coding/v3` 与 `doubao-seed-2-0-pro`。
- 小红书工具层：Playwright 驱动的小红书登录、搜索、列表、详情和主页读取工具。
- 测试层：Vitest，覆盖 workspace 安全持久化、Agent 状态合并和 XHS SDK。

该仓库不是 monorepo。`src/`、`electron/`、`tests/` 是同一个桌面应用的不同模块，没有独立子项目 manifest 或独立发布边界。

## 项目地图

| 路径 | 类型 | 职责 | 技术栈 / 关键点 | 详细文档 |
| --- | --- | --- | --- | --- |
| `README.md` | 用户入口文档 | 简要说明应用能力、开发和验证命令 | 中文 quick start | [README.md](README.md) |
| `src/` | 渲染层模块 | React 工作台 UI、配置面板、消息流、结果面板、详情弹窗、浏览器 fallback API | Vite、React、CSS Modules、Radix UI、`@/*` alias | 本文件 |
| `src/App/` | 页面组合模块 | 组合三栏布局、弹窗和页面级 hook | `useAppController` 拆分为小 hook | 本文件 |
| `src/components/` | UI 组件模块 | 按组件名目录组织 `index.tsx`、局部 `hooks.ts`、`helper.ts`、`constant.ts` 和私有子组件 | 组件 props 从 `src/types/components.d.ts` 引入 | 本文件 |
| `src/types/` | 共享类型模块 | 存放共享领域模型、API 契约和跨模块组件 props | `xhs-agent.d.ts`、`components.d.ts` | 本文件 |
| `src/shared/` | 共享运行时常量和兼容出口 | 默认 Agent 配置、空 workspace 状态、旧导入兼容 re-export | `constant.ts`、`types.ts` | 本文件 |
| `electron/` | Electron 主进程模块 | 窗口创建、IPC、配置保存、workspace 队列、Agent 执行、XHS cookies 持久化 | Electron、safeStorage、Playwright、Agent framework | 本文件 |
| `electron/xhs-sdk/` | 小红书工具模块 | Playwright 小红书页面操作和类型定义 | 登录、搜索、列表、详情、主页、工具封装 | 本文件 |
| `tests/` | 自动测试模块 | 验证 workspace 安全、Agent 候选状态和 XHS SDK 行为 | Vitest | 本文件 |
| `vite.config.ts` | 构建配置 | 配置 React、Electron main/preload 构建和 `@` alias | Vite、vite-plugin-electron、Babel decorators plugin | 本文件 |
| `vitest.config.ts` | 测试配置 | 配置 Vitest 和 decorator transform | Vitest、Babel | 本文件 |
| `electron-builder.json5` | 打包配置 | Electron Builder 应用标识和产物配置 | electron-builder | 本文件 |

## 跨项目关系

### 渲染层到 Electron

渲染层通过 `window.xhsAgent` 访问 preload 暴露的 `XhsAgentApi`。契约定义在 `src/types/xhs-agent.d.ts`，主要方法包括：

- `getConfig()`
- `saveConfig(config)`
- `getWorkspaceState()`
- `enqueueAnalysis(request)`
- `onWorkspaceState(listener)`

`electron/preload.ts` 通过 `contextBridge.exposeInMainWorld('xhsAgent', api)` 暴露 API；`electron/main.ts` 通过 IPC channel 处理 `config:get`、`config:save`、`workspace:get` 和 `analysis:enqueue`。

浏览器中的 Vite 预览没有真实 Electron 主进程，`src/lib/agent-api.ts` 会提供 fallback API，用于界面预览并提示真实 Agent 只在 Electron 应用中运行。

### Workspace 和持久化

`electron/workspace-service.ts` 是任务队列和工作台状态的核心：

- 持久化文件位于 Electron `app.getPath('userData')` 下，包括 `config.json` 和 `workspace-state.json`。
- `WorkspaceState` 汇总消息时间线、精选笔记、精选图片、队列、运行状态和配置锁定状态。
- 任务串行执行；存在 active 或 queued request 时配置锁定。
- 上次任务中断后会过期待确认的登录二维码，并从最近一次完成状态自动重试。
- API Key 和小红书 cookies 优先使用 Electron `safeStorage` 加密；不可用时只保留进程内可用值并返回 warning。

### Agent 和小红书工具

`electron/xhs-agent.ts` 封装 `XiaohongshuAgent`，将 Agent framework 的工具调用映射到小红书能力和结果维护：

- 小红书登录二维码、登录等待、状态检查和退出。
- 首页列表、搜索、详情、作者主页、当前账户主页读取。
- `update-results` / `get-results` 维护右侧精选笔记和图片。
- `end-agent` 完成任务。

`electron/xhs-sdk/` 使用 Playwright 管理小红书页面和 cookies。当前详情读取只返回页面初始显示的评论；仓库不提供发布、点赞、收藏或评论写操作。

### 构建和发布链路

`vite.config.ts` 指定 Electron 源码入口：

- main entry：`electron/main.ts`
- preload input：`electron/preload.ts`
- 构建输出：`dist-electron/main.js` 和 `dist-electron/preload.cjs`

源目录下 Electron 逻辑以 `.ts` 文件为准；不要把构建产物写回 `electron/`。`dist/` 和 `dist-electron/` 是构建输出目录。

## 运行与维护提示

### 常用命令

```bash
npm install
npm run dev
npm test
npm run lint
npm run build
npm run preview
```

说明：

- `npm run dev` 启动 Vite + Electron 开发环境，真实小红书工具在 Electron 主进程中运行。
- `npm run build` 会先执行 `tsc --noEmit`，再由 Vite 构建 renderer、Electron main 和 preload。
- `npm test` 使用 Vitest。不要套用 Jest 风格的 `--runInBand` 参数。

### 代码维护约定

- React 组件按名称目录组织，例如 `ComponentName/index.tsx`、必要时配套 `hooks.ts`、`helper.ts`、`constant.ts` 和私有子组件目录。
- 共享领域类型和跨模块组件 props 收拢在 `src/types/**/*.d.ts`。
- `src/shared/types.ts` 是兼容出口；新增共享类型优先放入 `src/types/`，运行时默认值放入 `src/shared/constant.ts`。
- Electron 源码入口是 `electron/main.ts` 和 `electron/preload.ts`，构建产物在 `dist-electron/`。
- `plans/` 当前被 `.gitignore` 忽略，适合存放临时技术方案，不作为仓库 canonical agent 文档。

### 文档更新要求

变更以下事实时，需要同步更新本文件和根级 prompt 文件：

- 运行命令、构建流程、测试命令或依赖变化。
- React 目录结构、共享类型位置、Electron 入口或 IPC 契约变化。
- `XhsAgentApi`、`WorkspaceState`、任务队列、配置锁定、持久化格式变化。
- 小红书工具能力、Agent 参数、外部服务接入方式变化。
- 新增独立子项目、迁移仓库结构或引入新的发布边界。
