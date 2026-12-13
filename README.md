# 山巅微光 · Summit Spark

一款用 JavaScript 和 Canvas 制作的精密平台跳跃游戏。高速穿过带双刻痕的青环，断桥会亮成能落脚的光阶。四幕十个房间藏着 12 枚微光。冲刺已满时拾起微光，可以再存一次冲刺，够到更高的落点。

[在线试玩](https://lunora-gather.github.io/summit-spark/)

## 开始攀登

首次点「开始攀登」就能进入第一关。向右走，用普通跳越过第一道山隙。R4 起房间变长，点亮中段营灯后，按 R 从营灯再试，按 T 从本房起点重新计时。

| 动作 | 舒适键位 | 经典键位 |
| --- | --- | --- |
| 方向 | WASD | 方向键 |
| 跳跃 / 冲刺 / 抓墙 | 空格 / K / J | C / X / Z |
| 回声召回 | Q | Q |
| 回到检查点 / 重开本房 | R / T | R / T |
| 暂停 / 练习 | Esc / P | Esc / P |

按 Esc 暂停或继续，按 P 打开练习，按 O 打开设置。键盘操作时，可以用 Tab 和 Shift+Tab 在面板中移动焦点。

从暂停页返回主菜单前会先确认。按 Esc 或点确认框外的背景可取消退出，游戏保持暂停。确认退出后，已完成的分房成绩和训练记录仍会保留，本次攀登无法续接。登顶后可直接返回主菜单或再来一次。

切换窗口或离开页面时游戏会暂停。用手柄返回游戏时，先松开按键，让摇杆回中，再继续操作。

触屏上可以横滑方向键转身，上下滑动选择斜向，再用另一根手指冲刺。冲刺键底部一段或两段实线代表剩余次数，虚线表示等待恢复。抓墙设为切换时，绿色亮点表示仍在保持。

设置里可以改键、调整触控大小、音量和辅助选项。舒缓模式提供 85% 速度、双冲刺和无限体力。攀登中启用过辅助，本轮就不计纪录。试听会保留静音设置，关闭声音分组或面板会结束试听。

登顶结算会显示用时、失误、微光和最长连锁。展开复盘后可以点标题或按 Esc 收起。漏了微光，可以从结算页回到对应房间寻光。练习登顶也会显示实际收集数，全程纪录则从正式攀登计算。练习面板支持用左右箭头逐房预览，或从列表直接选房。切换房间会更新提示、地形、训练记录和各项练习目标。底部按钮开始推荐练习，也可以直接点无失误、限时、技巧或高手进入对应练习。

手感校准提供七项练习，每项写明动作和时间要求。例如练习方向记忆时，先松开方向键，随即冲刺。只靠跑跳抵达终点会提示重练。

进度默认保存在当前浏览器。导入前会检查存档版本和格式，兼容早期未标版本的存档。浏览器禁止保存或空间不足时仍能游玩，刷新前请先导出进度。换设备前可以在设置里导出备份，也可以登录后使用 Appwrite 私有云存档。反馈问题时可在设置里复制本地诊断快照。

## 快速开始

准备 Node.js 24，在仓库根目录运行以下命令。游戏资源随仓库提供，启动后即可游玩。

```sh
npm start
```

[打开本地游戏](http://127.0.0.1:4173/)

## 仓库结构

| 位置 | 从这里改什么 |
| --- | --- |
| `public/index.html`、`public/summit-spark.css` | 菜单、HUD、表单和响应式布局 |
| `public/summit-spark.js` | 装配模块，协调输入、固定步长更新、绘制顺序与页面交互 |
| `public/modules/runtime/` | 本局状态、重试与换房、计分结算、轨迹采样和手感参数 |
| `public/modules/gameplay/` | 跳跃、冲刺、召回、拾取和机关接触判定 |
| `public/modules/rendering/` | 地形、机关、回放、粒子和画布提示 |
| `public/modules/game/` | 角色运动与碰撞、场景与角色绘制、房间创建与重试、光阶、动态机关、镜头和微光规则 |
| `public/modules/core/`、`public/modules/systems/` | 数学与格式化、设备输入、暂停与恢复、音频播放、本地进度、存档备份和云同步事务 |
| `public/modules/account/` | 登录、账号面板、云存档同步与冲突处理 |
| `public/modules/training/`、`public/modules/ui/` | 训练规则、练习与航线切换、面板焦点、地图预览、HUD 和登顶报告 |
| `public/assets/`、`public/vendor/` | 游戏美术、固定版本的 Appwrite SDK 和许可证 |
| `data/`、`tools/` | 房间验证快照、导出工具、自动检查与 Safari 回放 |

调整移动和碰撞时，先运行 `node tools/check-player-physics.mjs` 核对边界，再用后台 WebKit 回放十关。角色外观由 [player-art.mjs](public/modules/game/player-art.mjs) 绘制。

修改微光、弹簧或光继的触发规则时，从 [interactions.mjs](public/modules/gameplay/interactions.mjs) 入手。外观由 [entities.mjs](public/modules/rendering/entities.mjs) 绘制。`node tools/check-gameplay.mjs` 检查接触顺序、存档点和结算资格。

背景插画、视差和地标绘制集中在 [scenery.mjs](public/modules/game/scenery.mjs)。调整碎冰、相位台或巡游晶核时，修改 [obstacles.mjs](public/modules/game/obstacles.mjs)，用 `node tools/check-obstacles.mjs` 检查计时和碰撞边界。

修改关卡从 [room-data.mjs](public/modules/game/room-data.mjs) 入手。地图或训练合同有改动时，运行 `node tools/export-room-data.js --write` 更新快照。[架构说明](docs/ARCHITECTURE.md) · [房间数据契约](docs/DATA_CONTRACTS.md)

## 质量检查

```sh
npm run check
```

默认检查会核对关卡快照、地图与路线、输入和存档规则，并启动临时本地服务检查游戏资源。

日常浏览器调试使用后台无窗口 WebKit，可以在测试期间继续使用 GPT 桌面应用。首次使用或锁定依赖更新后安装项目指定的 WebKit。之后只需运行最后一条命令，脚本会自行启动临时游戏服务，从游客入口走完十关并验证零失误收齐 12 枚微光。

```sh
npm ci
PLAYWRIGHT_SKIP_BROWSER_GC=1 npx --no-install playwright-core install webkit
npm run test:webkit
```

**发布前须用原生 Safari 验证。** 可以在远程 Mac 上运行，也可以在用户当次同意后在本机运行。启动、激活或操作用户本机 Safari 前，必须先询问并等用户明确同意，再在该次原生测试命令末尾加 `-- --allow-local-safari`。两处均未完成时，向用户报告「原生 Safari 验证仍待完成」。

PR 会在 GitHub 托管的 Mac 上运行 `npm run test:safari` 和 `npm run browser-smoke`，覆盖练习地图、存档与账号、R4 和 R3 的往返操作等场景。

实体设备的拇指触达、手柄手感和音量平衡由人工试玩核验。[质量检查说明](docs/QUALITY_GATES.md) · [试玩清单](PLAYTEST_CHECKLIST.md) · [已知限制](KNOWN_ISSUES.md)

## 发布

合并到 `main` 后，GitHub Actions 先运行 Safari 回归和项目检查，再将 `public/` 发布到 GitHub Pages。部署步骤会执行 `npm run live-check`，逐文件核对线上资源与本地发布内容。游戏构建号可在 [页面入口](public/index.html) 的 `build-version` 查看。

[贡献指南](CONTRIBUTING.md) · [发布清单](RELEASE_CHECKLIST.md) · [版本记录](CHANGELOG.md) · [云存档配置](docs/APPWRITE_SETUP.md)
