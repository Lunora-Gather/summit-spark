# Maintenance tools

这里仅保留会直接阻止运行时、数据、存档、可访问性或发布回归的工具。一次性迁移脚本、未来补丁生成器和只验证计划文档的检查不进入长期维护面。

## 核心门禁

| 命令 | 作用 |
| --- | --- |
| `npm run check` | 默认发布门，组合语法、文档、公开面、Appwrite、数据、地图、训练状态和 HTTP 冒烟检查 |
| `npm run test:webkit` | 日常后台无窗口 WebKit，检查存档故障恢复、多标签页计数、训练切换、动作判定和游客十房全收集。默认使用临时本地服务，也可用 `SUMMIT_SPARK_URL` 指定部署地址 |
| `npm run test:safari` | PR 的远程 Mac 原生 Safari 检查，包含练习地图像素与存档恢复 |
| `npm run browser-smoke` | 原生 Safari 发布回归，覆盖主菜单、练习推荐、存档恢复、账号流程与手柄输入等场景 |
| `npm run browser-smoke -- --extended` | 原生 Safari 扩展用例，包括精确按键时序与部分关卡场景 |
| `npm run live-check` | 部署后逐文件比较线上 Pages 与本地 `public/`，并核对构建号、CSP、固定 Appwrite SDK 与固定发色约束；不加入离线默认门 |
| `npm run cloud-live-smoke` | 显式联网集成测试，创建并清理临时无邮箱用户，验证多会话并发、事务回滚与跨用户隔离；需要已登录管理 CLI |
| `npm run appwrite-check` | 使用已登录 Appwrite CLI，只读比较线上服务、认证、安全策略、Web 域名、数据库和私有表字段/权限；不读取用户存档，不加入离线默认门 |
| `npm run css-audit` | 拒绝被后续同选择器完整覆盖的顶层 CSS 规则；`--write` 只清理可证明无效的完整块 |
| `npm run route-audit` | 十房路线、训练合同和运行时钩子审计 |
| `npm run state-check` | 直接运行训练切换、受阻启动、重练和续练，核对存档版本 |
| `npm run smoke` | 本地服务器、安全响应头、公开文件白名单和关键资源检查 |

`node tools/check-gameplay.mjs` 检查单局状态隔离、同一步内的微光和补给、营灯时间、终点与危险物重叠、全程成绩与挑战写入。`node tools/check-storage.mjs` 还会用两个会话共用一份模拟存储，核对最快成绩与轨迹是否配对。

`node tools/check-room-runtime.mjs` 检查十房初始化和检查点重生。`node tools/check-input.mjs` 检查跨设备按键与手柄中断。`node tools/check-lifecycle.mjs` 用模拟时钟验证页面和画布同时中断时的恢复与异常帧重试。

运行 `node tools/check-audio-engine.mjs` 可用模拟音频时钟检查音量、试听取消与中断恢复。后台 WebKit 另外验证实际设置面板的试听状态和焦点切换。

`node tools/check-obstacles.mjs` 检查碎冰、相位台、巡游晶核与失误归因。`node tools/check-player-physics.mjs` 可独立验证移动、碰撞和落地规则，覆盖单向光阶、墙角修正范围和冲刺整列破门。

`check-core-format.mjs`、`check-core-math.mjs`、`check-room-data.mjs`、`check-effect-budget.mjs`、`check-landmark-progress.mjs`、`check-audio-cues.mjs`、`check-lumen-progress.mjs`、`check-storage.mjs`、`check-input.mjs`、`check-training.mjs`、`check-training-replay.mjs` 和 `check-ui-presentation.mjs` 直接导入公开模块，固定有限计时/差值、本地云时间、安全文本、数学、十房只读边界、长局视觉效果预算、山门/旧峰当前尝试地标进度、四幕声纹与转场节拍、本房微光重试回滚、存档精确同步/云冲突保护规则、输入映射、训练状态、五类房间推荐与三步计划目标、PB 路线动作语义，以及章节完成度/收束文案、Drill/合约/路线槽标签、五类 Drill 目标/实际练习句/悬停简报、房间训练/进度摘要、练习优先级、练习档案/长期挑战/手柄状态摘要、存档导入/备份摘要、安全反馈备注/模板、四幕汇总和本轮报告展示模型；它们由 `npm run check` 自动执行。

原生 Safari 可在远程 Mac 或经用户当次同意的本机运行。操作本机前须先询问并等待同意，单次命令的参数见[质量检查](../README.md#质量检查)。

浏览器回归会构造一份因果合法的十房训练档案，同时验证开始页、三步计划、四类队列、四张长期挑战和实际“继续训练”启动均消费同一组综合/Clean/Pace/Style/Expert 推荐结果。

`check-cloud-save.mjs` 用离线事务模型验证旧版本、提交竞态、首次建档、提交后读回、回滚和清理失败；由默认检查执行。

## 房间数据

- `lib/ice-replay.cjs` 为后台 WebKit 和发布前 Safari 提供相同的第八关碎冰按键回放。
- `lib/runtime-modules.js` 从运行目录收集模块，供语法、版本和本地 HTTP 响应检查使用。
- `lib/read-summit-data.js`：从房间模块直接读取地图、Route 航线和 Feel 校准项目，供快照导出和校验使用。
- `lib/validate-room-data.js`：地图、路线、Style/Expert 和 Feel 数据的共享验证器。
- `export-room-data.js`：生成或核对 `data/rooms.generated.json`。
- `report-room-data.js`：输出房间数据摘要，以及长房三个空间段的压力和微光所在屏。
- `check-data-contracts.js`、`check-maps.js`、`check-route-audit.js`：消费经过验证的快照。

更新房间数据后运行：

```bash
node tools/export-room-data.js --write
npm run check
```

`data/rooms.generated.json` 是验证快照，不是浏览器运行时输入。不要手工编辑。

## 安全与发布

- `check-public-surface.js`：检查单一 HTML 入口、CSP、版本号、Pages 暂存目录、嵌入保护，以及运行时函数、模块导入、顶层可变状态和 CSS 类消费者。
- `check-live-deployment.js`：发布后通过无缓存请求核对每个公开文件；Windows 的 Node 网络路径被系统拦截时回退到系统 HTTP 栈，比较仍保持一致。
- `check-appwrite-contract.js`：检查区域、最小服务面、认证策略和用户行级权限。
- `check-maintenance-tools.js`：检查工具语法、禁止已删除脚手架回归，并要求 GitHub Actions 固定完整提交 SHA。
- `check-docs.js`：检查维护者真正需要的文档和运行文件。

## 添加新检查

只有同时满足以下条件才新增脚本：

1. 能捕获真实产品或发布回归，而不是验证计划是否存在。
2. 可以在本地或 CI 稳定复现。
3. 已加入 `npm run check` 或有明确的人工运行入口。
4. 关卡和训练定义只从房间模块读取，避免从主脚本文本中提取数据。

短期一次性迁移应在独立分支完成并随任务删除，不应长期留在 `tools/`。
