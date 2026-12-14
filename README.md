# Npora Admin Template

面向中后台业务的 Vue 3 纯净模板，使用 TypeScript、Element Plus、Pinia 和 Vite。它提供可直接扩展的管理界面与前端能力，不捆绑演示后端或平台部署代码；项目可连接自有 API，并通过 MySQL 初始化和迁移脚本搭配对应后端。

## 模板特性

- **动态菜单与权限**：菜单按后端授权生成，支持菜单搜索、按钮级权限和清晰的页面白名单。
- **常见系统管理页面**：包含用户、部门、角色、菜单和字典管理，以及会话管理、权限预览和操作审计。
- **可配置的后台体验**：支持主题、布局、页签、界面语言及时区偏好，并兼顾深色模式和窄屏。
- **统一请求与接口约定**：基于 `@npora/request`，沿用查询参数、JSON 请求体和业务响应处理规则。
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

生成器默认创建纯净版，交互时只需选择 Vue 或 React；也可用 `--framework vue` 或 `--framework react` 指定框架。本仓库对应 Vue 模板。生成器不会替你选择包管理器、安装依赖或设置后端地址。生成后进入项目目录，按你的环境安装依赖；再依据生成项目中的接口文档和 `.env.development` 手动配置 API 地址。生成项目包含核心前端、MySQL 脚本及独立构建所需的配置、文档和测试。`VITE_AUTHENTICATOR_ENABLED` 默认关闭。启动前，按 [MySQL 初始化说明](database/mysql/README.md) 准备数据库，在自有后端初始化首个管理员；完成依赖与 API 配置后，运行项目的开发命令并用该管理员账号登录。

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
