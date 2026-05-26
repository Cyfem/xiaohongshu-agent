# 小红书智能分析助手

Electron + React + TypeScript 桌面应用，用于小红书笔记采集、结果浏览和趋势分析代理工具的首版壳。

当前版本实现的是可运行 UI 与模拟任务流：

- 左侧配置中心：DeepSeek 与爬虫参数配置
- 中间工作台：输入需求、查看实时任务日志和 Markdown 分析报告
- 右侧结果面板：浏览模拟笔记、图片、互动数据
- Electron IPC：配置保存、任务启动、任务事件推送
- 配置存储：非敏感配置写入 `userData/config.json`，API Key 优先使用 Electron `safeStorage`

## 开发

```bash
npm install
npm run dev
```

## 验证

```bash
npm run lint
npm run build
```

## 范围

首版暂不接入真实小红书登录、抓取、反爬处理、代理池或 DeepSeek 网络请求，后续可以在现有 IPC 接口上替换模拟任务实现。
