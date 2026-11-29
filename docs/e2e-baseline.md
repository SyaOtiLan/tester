# 社区产品 E2E 基线

每个产品按同一批次记录 Tester commit、被测产品 commit、运行模式、证据类型和场景计数。用例目录的业务场景数与 Playwright 执行数各自独立。通过率使用「一次通过 + 重试后通过」除以「通过 + 失败」，同时记录应执行用例的通过比例。跳过、预期失败、未执行和预检阻塞都需要单独说明。验收目标是应执行用例全部通过。

## 历史全量批次

首次通过 `yeying-tester overview` 采集的最近全量批次为 `2026-11-25_22-40-12+0800`。报告汇总 796 项，197 通过、413 失败、186 跳过。项目计数来自可归属的历史 JUnit 结果。该批次的运行模式、被测版本和重试细节没有保存。 [全量报告](https://tester.tidukongjian.com/report/runs/2026-11-25_22-40-12+0800/index.html)

2026-11-29 03:00 的新全量批次共 797 项，201 通过、415 失败、181 跳过。Node 与 Router 在该批次使用制品模式，产品服务没有运行，因此它们的失败计数不能当作产品缺陷。Node 同日上午的源码模式单项目批次为 61/61 通过。Router 源码模式批次有 116 项通过，唯一失败属于尚未交付的分组中继行为。Tester 修正已将该能力按产品当前边界明确跳过，并另设分组顺序持久化验收。该修正尚待新 Tester 包在 GPU 上复测。

| 产品         | 通过 | 失败 | 跳过 | 备注                         |
| ------------ | ---: | ---: | ---: | ---------------------------- |
| Book         |   28 |    2 |    5 | 该批次仍使用历史标识 `books` |
| Chat         |    3 |   65 |   26 |                              |
| Marketplace  |   53 |    0 |    5 |                              |
| Node         |    0 |   51 |    9 | 51 个失败均为连接拒绝        |
| Orchestrator |    0 |    0 |   10 | 只有跳过记录                 |
| Project      |    1 |   84 |   59 |                              |
| Router       |   61 |   40 |   16 |                              |
| Social       |    1 |   63 |   26 |                              |
| Wallet       |   50 |   37 |    7 |                              |
| Warehouse    |    0 |   71 |   23 |                              |
| Knowledge    |    — |    — |    — | 当前批次无可归属证据         |

以上表格仅使用本次全量归属结果。单产品历史报告保留各自的批次和运行条件。

## Node

| 批次                                                                                                              | 模式                                         | Tester / Node 提交    | 通过 | 失败 | 跳过 |
| ----------------------------------------------------------------------------------------------------------------- | -------------------------------------------- | --------------------- | ---: | ---: | ---: |
| [2026-11-27 08:47](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_08-47-27+0800/index.html) | 本地源码                                     | `db1b1c6` / `d7a20dc` |   49 |    2 |    9 |
| [2026-11-27 08:53](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_08-53-34+0800/index.html) | 本地源码，Tester 候选代码                    | `8882d69` / `d7a20dc` |   54 |    0 |    6 |
| [2026-11-27 09:04](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_09-04-23+0800/index.html) | 本地源码，Tester 候选代码                    | `3273676` / `d7a20dc` |   54 |    1 |    6 |
| [2026-11-27 09:13](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_09-13-04+0800/index.html) | 本地源码，Tester 候选代码                    | `76e9185` / `d7a20dc` |   55 |    0 |    6 |
| [2026-11-27 09:19](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_09-19-58+0800/index.html) | 本地源码，首次启用隔离审批和数据库场景       | `2e2a59c` / `d7a20dc` |   54 |    5 |    2 |
| [2026-11-27 09:23](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_09-23-14+0800/index.html) | 本地源码、隔离数据库                         | `d6eba97` / `d7a20dc` |   59 |    0 |    2 |
| [2026-11-27 09:32](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-27_09-32-25+0800/index.html) | 本地源码、隔离数据库，重复批次               | `7f653d7` / `d7a20dc` |   59 |    0 |    2 |
| [2026-11-28 10:52](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-28_10-52-50+0800/index.html) | 本地源码、隔离数据库，启用真实机器人投递     | `18f3573` / `d7a20dc` |   59 |    2 |    0 |
| [2026-11-28 11:02](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-28_11-02-41+0800/index.html) | 本地源码、隔离数据库，使用 Node Web 构建产物 | `dbe1aa2` / `d7a20dc` |   61 |    0 |    0 |
| [2026-11-29 08:28](https://tester.tidukongjian.com/report/projects/node/runs/2026-11-29_08-28-54+0800/index.html) | 本地源码、隔离数据库                         | `484b85b` / `d7a20dc` |   61 |    0 |    0 |

GPU 上的 PostgreSQL、Redis 和 Mailpit 可访问，Node 测试由 Tester 临时拉起源码 API 和 Web。Node 单项目批次创建专用 PostgreSQL 数据库和每批一次性 vault、管理员钱包。服务运行自动迁移后执行用例，结束时清除数据库及临时凭证。数据库断连、审核批准、发布及下线用例均已实际执行。

WebAuthn 初始失败由 WebAuthn origin 与浏览器 origin 不匹配导致。后续统一以 `localhost` 配置 Node Web、WebAuthn RP 和浏览器入口。市场详情首次失败是断言没有等待无钱包插件环境中的 Provider 发现窗口。通过 role 选择菜单并调整路由断言超时后复测通过。草稿初始跳转失败原因仍未确认，同场景后续通过。首次新增隔离数据库用例时有五项 fixture 失败，调整数据初始状态与签名载荷后通过。

11 月 28 日 10:52 批次中，钉钉 `ND-API-035` 和飞书 `ND-API-036` 均收到平台成功响应，结束了因缺少真实机器人配置而跳过的状态。本轮两项浏览器测试失败。`ND-E2E-001` 草稿 API 返回成功，页面留在编辑页。`ND-UI-007` 已进入详情路由，详情组件在断言时限内未渲染。同期 Vite 开发服务器记录了依赖优化触发的页面重载。

11:02 批次由 Tester 构建同一份 Node Web 源码并通过 Vite Preview 提供页面，消除了开发服务器在浏览器测试期间的依赖优化重载。两个浏览器场景沿用原断言，均通过。钉钉、飞书、Passkey 和邮箱 OTP 也在同一轮通过。本轮使用一个 worker、零重试，61 个执行场景全部首次通过。

Node 用例文档包含 58 个唯一业务 ID，均已实现。Playwright 列出 61 个执行场景，其中 3 个冒烟检查没有单独的业务 ID，`ND-UI-002` 有两个执行场景，另有一个场景同时覆盖 `ND-UI-001` 和 `ND-UI-004`。真实机器人用例从 Tester 的 `.env.local` 读取 `NODE_DINGTALK_WEBHOOK_URL`、`NODE_DINGTALK_WEBHOOK_SECRET`、`NODE_FEISHU_WEBHOOK_URL` 和 `NODE_FEISHU_WEBHOOK_SECRET`。

11 月 29 日全量批次中 Node 的 54 个失败来自制品模式连接未启动的 Node API 和 Web。批次记录的运行模式为 `deployed`，而 GPU `runtime.json` 未启用 `TESTER_LOCAL_SOURCE_MODE`。同日的 Node 源码模式测试重新启动当前 `main` 并通过全部 61 项，说明产品与用例仍然兼容。全量运行配置需要与 GPU 的服务启动策略保持一致，不能把连接拒绝解释为 Node 回归。

## Router

| GPU 批次                                                                                                            | 检出版本                                      | 通过 | 失败 | 跳过 |
| ------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- | ---: | ---: | ---: |
| [2026-11-28 12:23](https://tester.tidukongjian.com/report/projects/router/runs/2026-11-28_12-23-58+0800/index.html) | Tester `e044b06`，Router 社区 main `d3fe91c4` |  100 |    0 |   17 |
| [2026-11-28 12:53](https://tester.tidukongjian.com/report/projects/router/runs/2026-11-28_12-53-44+0800/index.html) | Tester `8db437c`，Router PR #318 `abe41366`   |  115 |    2 |    0 |
| [2026-11-28 13:02](https://tester.tidukongjian.com/report/projects/router/runs/2026-11-28_13-02-34+0800/index.html) | Tester `dcd7a22`，Router PR #318 `abe41366`   |  116 |    1 |    0 |
| [2026-11-29 08:32](https://tester.tidukongjian.com/report/projects/router/runs/2026-11-29_08-32-24+0800/index.html) | 本地源码，Router `bb673865`                  |  116 |    1 |    0 |
| [2026-11-29 09:45](https://tester.tidukongjian.com/report/projects/router/runs/2026-11-29_09-45-24+0800/index.html) | 制品模式                                      |   63 |   40 |   14 |

各批次使用 Node `d7a20dc`。候选批次使用批次专用 PostgreSQL 数据库、一个 worker 和零重试。13:02 的测试代码与 Tester PR #50 中的 `b619a90` 文件树相同。Responses 的七个场景、个人渠道的九个场景、告警迁移、钱包登录、订单全流程均已执行。RT-API-037 从订单详情取得额度，验证支付回调首次履约、重复回调只入账一次、失败回调保持余额。

11 月 29 日源码模式批次使用 Router `bb673865`，该提交尚未包含阶段三 PR #319。GR-E2E-001 至 013 的唯一失败因此反映的是该历史测试版本没有跨组中继实现，不能代表 PR #319 候选代码。后续在 GPU 隔离环境用阶段三候选代码复测时，117 项全部通过。Tester 随后补入 GR-E2E-014 持久化断言并移除 GR-E2E-001 至 013 的过期强制跳过。当前 Router 项目共有 118 项，新增的 GR-E2E-014 尚未纳入 GPU 批次。11 月 29 日制品模式批次的 40 个失败分散在登录、工作区、模型、充值和账户页面等 18 个 spec 中，符合 Router 服务没有运行时的连接失败特征，不能用于判定产品行为。

11 月 28 日 13:02 批次的唯一失败项是分组路由。GR-E2E-001 至 013 共用一个 Playwright 用例。该版本配置 B→A 后上游实际命中 A，且 Token API 未返回 `auto_failover`。后续 Router 阶段三候选已实现这组行为，并在隔离回归中通过对应验收。

## Wallet

| 批次                                                                                                              | 模式      | Tester / Wallet 提交 | 通过 | 失败 | 跳过 |
| ----------------------------------------------------------------------------------------------------------------- | --------- | -------------------- | ---: | ---: | ---: |
| [2026-11-29 09:04](https://tester.tidukongjian.com/report/projects/wallet/runs/2026-11-29_09-04-07+0800/index.html) | 本地源码  | `484b85b` / `ab92e23` |   55 |   38 |    1 |

该 GPU 批次使用旧 Tester 源码，38 项失败集中在钱包界面选择器、旧中文文案、默认网络和 EVM `chainId` 假设。当前 Tester `main` 已修正账户切换入口、测试钱包默认切到 Ethereum、钱包浏览器语言和相应的界面断言。使用当前工作区的 Tester `aa7d7a2` 运行同一 Wallet checkout 时，84 项通过、0 项失败、10 项跳过。9 个跳过项依赖 Node、Router、Warehouse 的 Web 地址，各 3 项。剩余 1 项是 Sepolia 真实交易用例，测试账户余额为 100407 wei，低于 0.00003 ETH 的执行门槛。

当前 Wallet 结果证明无外部产品依赖的 84 个场景已通过。跨产品 dApp 集成还需在 GPU 的完整源码依赖闭包下验证，Sepolia 真实交易仍需测试账户达到最低余额后才能形成执行证据。

## Book

| 批次                                                                                                               | 模式                  | Tester / Book 提交    | 通过 | 失败 | 跳过 |
| ------------------------------------------------------------------------------------------------------------------ | --------------------- | --------------------- | ---: | ---: | ---: |
| [2026-11-27 09:31](https://tester.tidukongjian.com/report/projects/books/runs/2026-11-27_09-31-22+0800/index.html) | 本地源码，Book PR #26 | `7f653d7` / `6d0be18` |   31 |    0 |    4 |

Book 基线发现 BK-DATA-028 的 Windows 开发手册含 CRLF。已将其转换为 LF 并提交 Book PR #26。BK-DATA-033/034 改为验证当前 VitePress 阅读器并构建首页和 API 规范页面，构建通过。剩余跳过项为可选站点在线检查和按当前源数据触发的条件场景。

## Marketplace

| 批次                                                                                                                     | 模式                       | Tester / Marketplace 提交 | 通过 | 失败 | 跳过 |
| ------------------------------------------------------------------------------------------------------------------------ | -------------------------- | ------------------------- | ---: | ---: | ---: |
| [2026-11-27 09:15](https://tester.tidukongjian.com/report/projects/marketplace/runs/2026-11-27_09-15-57+0800/index.html) | 本地源码                   | `8882d69` / `d023eda`     |   53 |    0 |    5 |
| [2026-11-27 09:30](https://tester.tidukongjian.com/report/projects/marketplace/runs/2026-11-27_09-30-28+0800/index.html) | 本地源码，远端冒烟网络异常 | `7f653d7` / `d023eda`     |   53 |    3 |    2 |

Marketplace 的文件和 schema 测试直接读取本地仓库。09:30 批次错误地把可选在线冒烟自动指向 GitHub Raw，GPU 出网连接被重置，导致三项远端请求失败，属于环境连通问题。已移除自动启用在线冒烟的行为，后续只在明确配置站点地址时运行这些检查。
