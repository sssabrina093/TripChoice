# TripChoice 数据库（MySQL + Navicat）

Navicat 是管理客户端，应用连接 MySQL 服务。需要 MySQL 8.0.16 或以上，数据库 tripchoice；密码配置在 backend/.env。

## 初始化与迁移

1. 新数据库在 Navicat 执行 001_schema.sql，再执行 002_seed.sql；已有业务表不要重复导入初始化脚本。
2. backend 目录运行 `node migrate.mjs` 创建持久会话表。
3. 运行 `node migrate-features.mjs` 创建管理员、协作、评价表；或在 Navicat 执行 004_features.sql。
4. 可运行 `node seed-places.mjs` 导入 003_places.json 的补充景点，原有景点不重复插入。
5. 运行 `node seed-malls.mjs` 导入 005_malls.json 的商场数据（需要已有 Shopping Malls 分类）。
6. 运行 `node seed-more-places.mjs` 导入 006_more_places.json 的 35 个补充地点及多对多分类。脚本在事务内执行，可重复运行，不覆盖原有地点或用户数据。本次导入后共 53 个地点、10 个分类；一个地点可属于多个分类。

006_more_places.json 包含英文简介、行政区、经纬度、已检查的图片链接和来源页面，覆盖主题公园、博物馆、历史建筑、海滩、离岛、自然路线及市场。资料来源为对应 Wikipedia / Wikidata 条目及 Wikimedia Commons 图片页面；标志和地图缩略图已为大馆、南丫岛和地质公园替换为实景照片。坐标是地点参考点，并非经过验证的步行入口。未导入开放时间或实时票价。

如需重新获取公开资料，可运行 `node seed-more-places.mjs --fetch`。网络获取与数据库导入分开；先检查生成的数据文件，再运行不带参数的导入命令。资料缺少照片或坐标的候选地点会跳过。

本机数据库本次已完成迁移，新功能已连接实际 MySQL，无需重复导入。管理员邮箱按用户本次选择设置。

## 表与约束

- users、sessions：用户和持久会话，密码与令牌不存明文。
- destinations、places、categories、place_categories：目的地、景点、多对多分类。
- saved_places：用户与地点联合唯一，个人收藏与备注。
- trips、trip_days、itinerary_items、transport_modes：旅行、每日安排、顺序、交通；version 防止并发覆盖。
- expenses、expense_categories：DECIMAL 金额与支出分类；trip_budget_summary 聚合视图。
- visited_destinations：个人已去地点。
- admin_users：管理员 ID，关联 users。
- trip_members：行程与用户联合主键，viewer/editor 角色、invited/accepted 状态。
- place_reviews：景点与用户联合主键，每人每景点一条评价，评分 1–5。

全部迁移后有 17 张表和 1 个预算视图。Navicat 可用以下只读查询展示功能：

```sql
USE tripchoice;
SELECT p.name,COUNT(r.user_id) AS reviews,ROUND(AVG(r.rating),1) AS rating
FROM places p LEFT JOIN place_reviews r ON r.place_id=p.id GROUP BY p.id,p.name;

SELECT t.name,COALESCE(c.name,'Uncategorized') AS category,
       SUM(e.planned_amount) AS planned,SUM(e.actual_amount) AS actual
FROM expenses e JOIN trips t ON t.id=e.trip_id
LEFT JOIN expense_categories c ON c.id=e.category_id
GROUP BY t.id,t.name,c.id,c.name;

SELECT t.name,u.display_name,m.role,m.status
FROM trip_members m JOIN trips t ON t.id=m.trip_id JOIN users u ON u.id=m.user_id;
```

外键保持引用完整性；行程变更、排序、预算替换和权限变更由后端事务处理。不要手工改版本号或删除关联记录。
