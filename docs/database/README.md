# 数据库模型

正式 SQL 位于根目录 [database/](../../database/README.md)。[在线数据库指南](https://www.npora.live/database/)提供表关系与接入说明。

MySQL 8.0.16+ 的初始化顺序：

1. [01-schema.sql](../../database/mysql/01-schema.sql)：用户、部门、角色、菜单/按钮权限、用户角色关联、角色菜单关联六张表。
2. [02-seed.sql](../../database/mysql/02-seed.sql)：基础部门、角色、系统菜单、按钮权限与授权，不含演示用户和示例页面。
3. [03-dictionaries.sql](../../database/mysql/03-dictionaries.sql)：字典类型、数据、基础选项及菜单权限。
4. [04-query-indexes.sql](../../database/mysql/04-query-indexes.sql)：核心列表、状态筛选和树形查询联合索引。
5. [06-sort-indexes.sql](../../database/mysql/06-sort-indexes.sql) 和 [07-recent-users-index.sql](../../database/mysql/07-recent-users-index.sql) 补齐排序和最近用户索引。

按功能选择扩展脚本。

- [08-audit-logs.sql](../../database/mysql/08-audit-logs.sql) 启用审计表和权限。之后可按需执行 [09-session-management.sql](../../database/mysql/09-session-management.sql) 和 [10-audit-lookup-indexes.sql](../../database/mysql/10-audit-lookup-indexes.sql)。
- 可选 [05-authenticator.sql](../../database/mysql/05-authenticator.sql)：验证器加密密钥、绑定及防重放状态。

执行命令、权限范围、账号初始化与已有数据库的处理方式见 [MySQL 使用说明](../../database/mysql/README.md)。脚本不会删除或覆盖已有表；原 `docs/database/schema.sql` 的表结构已迁移到上述正式目录，不再维护重复副本。

数据库实体与前端 DTO 分开定义，前端契约以 `src/api/types/` 为准。后端负责密码哈希、认证、接口授权、唯一性、字段校验和事务。模型规则见 [RBAC 说明](../rbac.md)。

时间统一为 Unix 毫秒数字：MySQL 使用 `BIGINT`，参考后端 SQLite 使用 `INTEGER`，接口使用 TypeScript `number`，无值为 `null`。旧 MySQL 库使用 `database/mysql/upgrades/01-millisecond-timestamps.sql`；线上演示的 D1 迁移由线上仓库单独管理。已有数据库先核对已执行的迁移，再依次补齐缺失版本。
