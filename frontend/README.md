# TripChoice 前端

React + Vite，连接 Express API 和 MySQL。浅绿色界面，地图保留现有 MapLibre / Stadia Maps 配置。

## 启动

先启动 MySQL 和 backend，再在本目录运行 `npm.cmd install`、`npm.cmd run dev`。Vite 将 `/api` 代理到 `127.0.0.1:3001`，只启动前端无法登录或保存账号数据。生产构建：`npm.cmd run build`；生产环境还需为 `/api` 配置同源反向代理。

## 功能入口

- **Explore**：名称/地区搜索、分类与地区组合筛选、每页 6 个景点；点击图片、名称或 Read more 进入完整景点介绍，返回保留筛选和页码；收藏、加入行程、评分与评论。每人每个景点一条评价，可更新和删除。
- **My trips**：创建、编辑、切换、删除行程；每日安排、时间、交通方式与顺序；Budget 支出分类、总计及分类占比。保存后统计从数据库重新读取。
- **Travel together**：所有者邀请已注册邮箱，对方在 My trips 接受后获得只读或编辑权限。所有者可调整、撤回权限，协作者不能删除行程或管理成员。
- **Saved**：收藏、备注、加入行程。
- **Admin**：仅管理员显示，管理景点/分类、查看数量统计。已有行程、收藏或评价引用的景点不能直接删除。

账号模式下，行程、预算、收藏修改后点击顶部 **Save changes**；评价、协作、管理员操作和已去地点即时保存。并发修改会报告版本冲突，避免静默覆盖。

游客行程仅供只读预览。点击任何创建行程入口会先打开登录／注册窗口，成功后继续创建；加入行程、编辑及保存也要求登录。游客收藏和已去地点保存在 localStorage 的 `tripchoice-demo-v1`，登录后读取账号数据库数据，不自动导入游客数据。这些交互改动沿用现有表和接口，没有新增表或更改表结构。令牌保存在当前标签页 sessionStorage，8 小时过期。

主要模块：Explore.jsx、Reviews.jsx、BudgetPanel.jsx、Collaboration.jsx、Admin.jsx；新增样式 features.css。地图和图片需要外部网络。邀请是站内邀请，不发送邮件；协作通过保存和 Reload 同步，未实现实时推送。

## 个人资料与行程导出

登录后点击账号栏 My profile 修改显示名称，Save profile 即时写入 MySQL，无需点击行程的 Save changes。邮箱只读。

My trips 中当前行程标题旁点击 Export / Print：预览所有日期的安排、交通方式、备注和预算明细；Download HTML 下载无外部依赖的行程文件；Print / Save PDF 调用浏览器打印，选择另存为 PDF。导出包含当前页面的草稿并标记，不会自动保存账号数据。只读协作者也可以导出已加载的共享行程。导出不包含交互地图。
