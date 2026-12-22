# Npora Admin · Vue

面向中后台业务的 Vue 3 纯净模板，使用 TypeScript、Element Plus、Pinia 和 Vite。它提供可直接扩展的管理界面与前端能力，不捆绑演示后端或平台部署代码；项目可连接自有 API，并通过 MySQL 初始化和迁移脚本搭配对应后端。

**1.3.0** 支持在生产构建时生成 gzip 副本，并可按需输出分块体积报告。查看[更新记录](CHANGELOG.md)。

## 模板特性

- **动态菜单与权限**：菜单按后端授权生成，支持菜单搜索、按钮级权限和清晰的页面白名单。
- **常见系统管理页面**：包含用户、部门、角色、菜单和字典管理，以及会话管理、权限预览和操作审计。
- **可配置的后台体验**：支持主题、布局、页签、界面语言及时区偏好，并兼顾深色模式和窄屏。
- **统一请求与接口约定**：基于 `@npora/request` 2.1，统一查询参数、JSON 请求体和业务响应处理。切换账号时取消旧会话请求，写操作默认不自动重试。
- **适配自有后端**：交付正式 MySQL 初始化及迁移 SQL；前端权限用于界面控制，数据与接口仍由接入方后端鉴权。
- **纯净、易扩展**：页面、API 模块、共享组件和状态目录清晰，适合从基础后台继续构建业务系统。

[![操作演示 GIF：从登录进入工作台，再打开用户管理](docs/showcase/overview.gif)](https://vue.npora.live)

[Npora 官网](https://www.npora.live/) · [Vue 在线演示](https://vue.npora.live/) · [React 在线演示](https://react.npora.live/) · [页面截图](docs/showcase/README.md)

演示账号：`admin`，密码：`123456`。体验改密、验证器绑定或会话撤销时，请使用自己创建的测试账号。

GIF 使用隔离示例数据。公开演示通过 [Npora Online](https://github.com/npora/online/tree/main/vue) 构建和部署。本仓库仅交付 Vue 纯净前端及正式 MySQL 初始化和迁移脚本；演示 API、演示数据和部署配置由线上仓库维护。

## 界面预览

<details>
<summary>查看静态截图：登录、首页、用户管理、角色管理和操作审计</summary>

| 登录页                                                        | 后台首页                                                                |
| ------------------------------------------------------------- | ----------------------------------------------------------------------- |
| [![登录页](docs/showcase/login.png)](docs/showcase/login.png) | [![后台首页](docs/showcase/dashboard.png)](docs/showcase/dashboard.png) |

![用户管理](docs/showcase/users.png)

![角色管理](docs/showcase/roles.png)

![操作审计](docs/showcase/audit-log.png)

</details>

## 快速开始

需要 Node.js 22.18 或更新的 22.x，或 Node.js 24.11 及以上版本；建议使用 Node.js 24 LTS。

```sh
npx @npora/create-admin@latest my-admin
```

交互模式默认选择 Vue。生成后自行安装依赖，使用自己后端创建的账号登录。需要固定版本时，使用 `npx @npora/create-admin@1.3.0 my-admin --framework vue`。模板声明 `@npora/request` 为 `^2.1.2`，1.3.0 的 npm 锁文件固定为 `2.1.2`。请求库的独立文档补丁不会改变已发布的模板。

1. 进入 `my-admin`，使用自己的包管理器安装依赖。使用 npm 时执行 `npm ci`。
2. 按 [MySQL 初始化说明](database/mysql/README.md) 建库，在后端创建首个管理员并实现[接口契约](docs/api.md)。验证器入口默认关闭。
3. 在 `.env.development` 配置 `VITE_API_URL`，默认连接 `http://localhost:8080`。开发代理会把 `/api/auth/login` 原样转发到 `/api/auth/login`。旧版后端若使用 `/auth/login`，在 `.env.development.local` 设置 `VITE_API_STRIP_PREFIX=true` 后重启 Vite。
4. 运行 `npm run dev`，打开 `http://localhost:8000`。上线前执行 `npm run check:all` 和 `npm run build`，按[部署指南](docs/deployment.md)配置同源接口和前端路由回退。

## 与 React 模板的关系

Vue 与 [React 姊妹模板](https://github.com/npora/admin-template-react)分别维护各自框架的界面实现，共用 API、会话、权限码、动态菜单标识和时间戳语义。选择熟悉的框架即可；需要 React、TSX 和 Ant Design 时使用 React 仓库。本仓库提供 Vue 3、单文件组件和 Element Plus 版本。

## 使用指南

- [会话管理与权限预览](docs/account-management.md) · [登录、改密和 Google Authenticator](docs/authentication.md)
- [接口契约与操作审计](docs/api.md) · [权限模型](docs/rbac.md) · [MySQL 初始化和升级](database/mysql/README.md) · [SQL 在线指南](https://www.npora.live/database/) · [API 接入指南](https://www.npora.live/api-guide/)
- [开发配置](docs/development.md) · [新增业务页面](docs/new-business-page.md) · [目录职责](docs/project-structure.md)
- [应用设置、菜单搜索与缓存](docs/development.md#本地偏好与缓存)
- [生成器参数](https://github.com/npora/create-admin) · [npm 包](https://www.npmjs.com/package/@npora/create-admin)

## 本仓库开发

`npm ci` 安装依赖。启动自己的 API 后，运行 `npm run dev`，开发服务按 `.env.development` 连接后端。提交前运行 `npm run check:all`。[开发检查](docs/development.md)

## 多页面缓存和版本更新

以下变量在构建时读取，修改后需重新构建。

- `VITE_PAGE_CACHE_LIMIT=10` 控制后台最多保留的非活动页面实例数。仅缓存启用了 `keepAlive` 的页面，按最近访问顺序淘汰。设为 `0` 可关闭非活动页面缓存。标签仍可见，重新进入被淘汰的页面会重建组件。
- `VITE_BUILD_COMPRESS=true` 为至少 10 KiB 且压缩后更小的文本构建产物生成 `.gz` 副本。原文件保持可用。设置 `VITE_BUILD_ANALYZE=true` 可生成 `dist/bundle-report.json`。详见[部署指南](docs/deployment.md)。
- `VITE_PWA_ENABLED=true` 在生产环境注册版本检查服务。设为 `false` 可停止生成、注册和轮询 `sw.js`。它不预下载所有页面，也不缓存 API。前台每 5 分钟检查一次，返回前台时按 60 秒节流。支持 Web Locks 和本地存储时，同源标签协调检查，但每个标签独立确认刷新。

发布时先上传新资源，再切换入口。对入口 HTML 和 `sw.js` 启用重新验证，至少保留上一版带哈希的 JS 和 CSS。用户长期停留在旧版本时，可按实际会话时长延长保留期。加载失败时请检查网络，保存编辑内容后再手动刷新。

主要编辑表单离开时会提示确认。浏览器刷新或关闭时使用浏览器原生离开提示，不持久化草稿。新业务表单需要主动接入 `useUnsavedChanges`。
