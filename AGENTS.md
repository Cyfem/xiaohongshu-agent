<!-- BEGIN bootstrap-project-agent-docs -->
## Repo Context

- 先阅读 [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) 获取仓库总览、项目地图和跨项目关系。
- 再按改动范围阅读相关项目介绍：
  - 当前仓库是单个 Electron + React 桌面应用，没有独立子项目 overview；按 `PROJECT_OVERVIEW.md` 的项目地图定位 `src/`、`electron/`、`electron/xhs-sdk/`、`tests/` 和配置文件职责。

## Working Rules

- 修改前先确认当前改动属于哪个项目或目录层级，跨模块改动要同时理解渲染层、Electron 主进程、workspace 服务和小红书工具链路。
- 如果改动影响目录结构、命令、接口、数据模型、部署方式或外部依赖，必须同步更新根文档和相关项目说明。
- 每次完成改动后，review 本次涉及的项目介绍文件以及 `AGENTS.md`、`CLAUDE.md` 是否需要更新。
<!-- END bootstrap-project-agent-docs -->
