# TripChoice API

## DeepSeek travel assistant

The sidebar uses `POST /api/assistant/chat` through Express and the direct DeepSeek provider in the AI SDK. It requires a signed-in account. `GET /api/assistant/status` reports configuration availability without exposing the key.

Set `DEEPSEEK_API_KEY` and `DEEPSEEK_MODEL=deepseek-flash` in `backend/.env`, then restart the backend. Never put the key in frontend code or a `VITE_` environment variable. Model names follow the [DeepSeek API documentation](https://api-docs.deepseek.com/).

Messages are kept in browser memory for the current account, cleared on account changes and not saved in MySQL. Only questions and recent conversation history are sent by default. The optional “Share current itinerary and budget” checkbox adds the visible day/stop/time/transport snapshot and total budget, excluding account details and private notes. The backend supplies a small public place catalogue. The assistant only gives suggestions; it cannot modify trips or book travel.

Requests are limited to 2,000 characters per question, 13 messages, 8 calls per user per minute and one active call per user. Provider calls time out after 45 seconds and have no automatic paid retries. Upstream credentials and error bodies are never returned to the browser. Limits are per process; a multi-instance deployment would need a shared rate-limit store.

Run `node check-assistant.mjs` for mocked API/provider checks (no paid calls). `node check-assistant-live.mjs` performs one small real DeepSeek connection test with the configured key, without sending account or trip data. No database migration is required.

Express + mysql2，默认监听 `127.0.0.1:3001`。在本地 `.env` 配置 MySQL，不提交密码。新环境先导入 database/001_schema.sql 与 002_seed.sql，然后在本目录执行：

```powershell
npm.cmd install
node migrate.mjs
node migrate-features.mjs
npm.cmd run dev
```

GET `/api/health` 应返回 database: connected。管理员必须先注册，再运行 `node migrate-features.mjs "已注册邮箱"` 授权指定账号，其他用户默认普通用户。迁移可重复运行，保留业务数据。

## API

所有路径以 `/api` 开头。私人接口使用 `Authorization: Bearer <token>`，服务端从会话获取身份。

| 模块 | 接口 |
| --- | --- |
| 登录 | POST /auth/register、/auth/login、/auth/logout；GET /auth/me |
| 景点 | GET /places?q=&category=&district=&page=1&pageSize=6；GET /categories、/options |
| 评价 | GET /places/:id/reviews?page=1；GET/PUT/DELETE /places/:id/review（自己的评价） |
| 行程 | GET/POST /trips；GET/PUT/DELETE /trips/:id |
| 每日安排 | PUT /trips/:id/days/:day/items |
| 预算 | GET/PUT /trips/:id/budget，GET 包含分类聚合 categories |
| 收藏 | GET /saved；PUT/DELETE /saved/:placeId |
| 已去地点 | GET/POST /visited；DELETE /visited/:id |
| 协作 | GET /collaboration/invitations；POST /collaboration/:id/invitation 接受/拒绝 |
| 成员 | GET/POST /collaboration/:id/members；PUT/DELETE /collaboration/:id/members/:userId |
| 管理员 | GET /admin/stats；POST /admin/places、/admin/categories；PUT/DELETE /admin/places/:id、/admin/categories/:id |

注册：`{email,password,displayName}`，密码 10–128 字符，scrypt 哈希。数据库保存令牌 SHA-256 摘要，会话 8 小时过期，重启不丢失。

创建行程：`{name,destination_id,start_date,end_date}`；修改还需 version。每日安排：`{version,items:[{place_id,arrival_time:"10:00",transport_mode_id:null,note:""}]}`。预算：`{version,budget:100,expenses:[{name:"Lunch",planned_amount:30,actual_amount:25,category_id:null}]}`，金额使用行程币种，不含汇率换算。

邀请：`{email,role:"viewer"}` 或 editor；回复：`{action:"accept"}` 或 decline。接受前不能访问行程。只有所有者可管理成员或删除行程。评价：`{rating:5,comment:"..."}`，评分 1–5，评论最多 2000 字符。

写入使用事务、外键和版本校验。过期版本返回 409，只读成员写入返回 403，无权读取行程返回 404。管理员权限每次请求查库。预算使用 SUM/GROUP BY，评价使用 AVG/COUNT，成员和分类使用关联查询。

## 验证

在配置好的本地开发数据库执行：

```powershell
node check-trips.mjs
node check-frontend.mjs
node check-features.mjs
```

测试生成唯一临时记录并清理，覆盖保存/重新读取、搜索分页、评价去重、分类统计、协作权限、并发冲突和管理员限制。不要指向生产数据库。上线时使用仅有应用必要权限的 MySQL 账号。

个人资料：PATCH /api/auth/me {displayName}，只更新当前会话用户的名称，校验 1–80 字符；邮箱、用户 ID 和管理员权限不能通过此接口修改。无需数据库迁移。
测试：node check-profile-export.mjs，验证名称校验、账号隔离、数据库持久化及重新登录，同时检查导出日期、金额和 HTML 转义。

## DeepSeek itinerary proposals

Set `DEEPSEEK_API_KEY` in `backend/.env` and restart the backend. The key is never sent to the browser. `DEEPSEEK_MODEL` defaults to `deepseek-flash`.

`POST /api/assistant/chat` requires login and returns a reply plus an optional itinerary proposal. Proposals use verified catalogue places, up to 14 days and 6 stops per day. Chatting and generating a proposal do not write to MySQL. The user previews the stops, chooses a start date, then selects **Agree & save itinerary**.

`POST /api/assistant/plans/:id/confirm` accepts `{confirmed:true,start_date:"2026-12-12"}`. The server binds the proposal to its owner, ignores replacement plan/user fields, and creates the trip, days, stops and budget in one transaction. Existing trips are not overwritten. Budget values are estimates, not actual expenses. Repeated/concurrent confirmations of the same proposal return the same trip during its lifetime.

Pending proposals and confirmation receipts live in server memory for one hour; a server restart clears them. Saved trips remain in MySQL. Generate a new proposal if an unsaved one expires. This local single-process implementation would need a shared durable proposal store before scaling across servers. No database migration is required.

Verification: `node check-assistant.mjs` uses mocked provider responses. `node check-assistant-plans.mjs` uses temporary accounts in the configured development database, verifies persistence/rollback/permissions/retries, and cleans up its records. Neither test makes paid AI calls.
