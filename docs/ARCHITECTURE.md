# 项目架构

《山巅微光》是可直接部署的 Canvas 静态应用。浏览器从一个页面启动游戏。主运行时协调每一帧的游戏逻辑，各领域模块提供规则、数据、绘制函数与存档操作。

## 当前目录

| 入口 | 职责 |
| --- | --- |
| [index.html](../public/index.html)、[样式表](../public/summit-spark.css) | 启动界面、Canvas、HUD、练习与设置面板。CSS 处理布局、交互状态和设备尺寸。 |
| [主运行时](../public/summit-spark.js) | 创建运行实例，连接输入与界面回调，控制物理步长、更新顺序和场景绘制顺序。 |
| [runtime](../public/modules/runtime/) | `run-state.mjs` 创建和重置单局状态。`attempt.mjs` 管理换房与重试，`paths.mjs` 记录轨迹，`scoring.mjs` 结算分段与全程成绩，`tuning.mjs` 保存参数。 |
| [gameplay](../public/modules/gameplay/) | `actions.mjs` 处理跳跃、冲刺与召回。`interactions.mjs` 更新机关并判定玩家接触。 |
| [rendering](../public/modules/rendering/) | 分别绘制地形、房间物件、回放和提示层。`effects.mjs` 管理粒子、残影与光迹的生命周期。 |
| [account](../public/modules/account/) | 维护登录会话、账号面板、云同步时机和冲突选择。 |
| [game](../public/modules/game/) | `room-data.mjs` 定义地图、光阶、挑战、训练航线和手感校准项目。`world-model.mjs` 提供镜头、出入口、相位台周期和巡游晶核轨迹计算。`terrain-art.mjs` 绘制地形与机关。同目录还管理微光回滚、地标进度、音效数据和视觉效果预算。 |
| [core](../public/modules/core/) | 固定步长预算、几何、计时与文本格式化。 |
| [systems](../public/modules/systems/) | `controls.mjs` 接收浏览器输入，`input.mjs` 合并设备状态并管理缓冲，`lifecycle.mjs` 调度帧与恢复，`audio.mjs` 负责 Web Audio 播放与中断恢复，`storage.mjs` 负责存档校验与恢复，`cloud-save.mjs` 使用调用方提供的 TablesDB 客户端执行同步事务。 |
| [training](../public/modules/training/)、[ui](../public/modules/ui/) | `state.mjs` 提供训练规则，`drills.mjs` 管理本次练习与航线切换，`coaching.mjs` 生成推荐与提示。界面模块处理练习面板、地图预览、HUD 和登顶报告。`dialogs.mjs` 管理面板状态与焦点，`training-hud.mjs` 绘制练习与挑战提示。 |
| [assets](../public/assets/)、[vendor](../public/vendor/) | 章节插画、材质与图标，以及随游戏发布的 Appwrite SDK 和许可证。 |

## 依赖方向

- **游玩**　页面加载主脚本，主脚本装配运行实例，各模块按需直接导入共享规则与数据。输入缓冲进入固定步长更新，碰撞与机关更新本局状态，随后绘制场景和 HUD。
- **存档**　进度先保存到浏览器。登录后可以按用户同步到 Appwrite 私有行，上传时检查版本，冲突时让玩家选择。游戏玩法不依赖网络。[云存档配置](APPWRITE_SETUP.md)
- **关卡维护**　浏览器直接读取房间模块。导出器直接读取同一模块中的关卡与训练数据，生成 `data/rooms.generated.json`。地图检查、路线审计和数据报告消费这份快照。[数据契约](DATA_CONTRACTS.md)
- **发布**　[本地服务器](../game-server.js)按白名单提供 `public/` 文件。Pages 工作流暂存和上传同一目录，部署后核对线上文件。[发布流程](../.github/workflows/pages.yml)

## 输入与帧调度

- [controls.mjs](../public/modules/systems/controls.mjs) 处理键盘快捷键、输入法、触控指针归属和滑动瞄准。[input.mjs](../public/modules/systems/input.mjs) 区分按住与刚按下的动作。主脚本每个显示帧读取一次手柄，首次物理更新后清除本帧的按下记录。没有物理更新时保留待处理动作。
- 手柄读取抛出异常时，移动输入归零，保留上一次按键记录，避免同一次按住重复触发重试。失焦后需要手柄回到中立状态。设置面板内仍可使用手柄菜单键关闭面板。
- [lifecycle.mjs](../public/modules/systems/lifecycle.mjs) 统一管理动画帧和出错后的延迟重试。页面隐藏、进入浏览器往返缓存或画布上下文丢失时取消调度。只有这些状态全部解除才重新计时，窗口失焦和异常暂停单独判断。主脚本仍持有物理步长累积值、关卡更新和渲染顺序。

## 角色、机关与场景

- [room-runtime.mjs](../public/modules/game/room-runtime.mjs) 在启动时校验地图与入口。每次进入或重试都根据当前微光记录重新创建机关、碰撞格和绘制分组。同一房间内，光阶和绘制分组引用正在更新的机关。重生保留检查点与符合时间窗口的自动重试输入，整房重开重新记录起点。
- [player-physics.mjs](../public/modules/game/player-physics.mjs) 在启动时接收数学函数。每次更新显式传入当前房间和角色，按水平、竖直的顺序推进。移动遇到障碍时处理墙角修正，返回落地类型。冲刺穿过门时，每次把同一批击破的门交给 `actions.mjs` 计分和播放反馈。
- [player-art.mjs](../public/modules/game/player-art.mjs) 读取角色、残影与舒适设置。主脚本按场景层次调用残影、动作光效和角色绘制。竖屏放大只影响画布。尖刺绘制与命中计算共用物理模块的只读轮廓。
- [obstacles.mjs](../public/modules/game/obstacles.mjs) 创建动态机关。角色运动前，主脚本用同一物理步长推进碎冰、相位台和巡游晶核。机关模块只更新房间内的数据，返回碎冰开裂、坍塌与靠近机关的事件。`interactions.mjs` 据此触发训练记录、提示、音效和粒子。
- [scenery.mjs](../public/modules/game/scenery.mjs) 管理插画预取、缓存、房间过渡和备用山景。主脚本提供镜头位置、章节、地标进度与舒适设置。开启减少动态效果后，背景绘制固定使用零时间和零镜头偏移，玩家与地形仍随游戏镜头移动。
- 新增模块时，在使用它的文件里用带构建号的相对路径导入，并加入本地服务器白名单。升级构建号时同步更新 HTML、入口和模块内部的导入地址。[依赖检查](../tools/lib/runtime-graph.js) 从入口遍历依赖，拒绝版本不符、循环引用、同一文件重复导入和不可达模块。本地 HTTP 检查对实际响应做同样的验证。

## 面板与声音

- [dialogs.mjs](../public/modules/ui/dialogs.mjs) 统一管理设置、账号与练习面板。模式为空表示面板已关闭。面板内部切换保留原入口，点击遮罩上的其他入口会更新焦点返回位置。每次打开和关闭都会更新会话编号，过期的账号回调不能再移动焦点。登顶结算与设置面板共用 Tab 导航逻辑。
- [audio-cues.mjs](../public/modules/game/audio-cues.mjs) 保存音色、章节和弦与提示音数据。[audio.mjs](../public/modules/systems/audio.mjs) 用同一音频时钟安排环境声、动作音效与试听，分别跟踪它们的播放状态。再次试听会取消上一段，静音、窗口失焦和隐藏页面会停止声音。音频恢复期间，过期的动作音效与已取消的试听不会补播。
- 主脚本负责开关面板时释放按键、暂停或恢复游戏，并根据当前章节和流程触发音效。

## 状态与结算

- `resetRun` 原地重置本局对象。保留已经离开主菜单的状态和回声教程是否已展示，重新创建收集集合、各房计时、失误记录与技巧标记。训练选择和长期记录另行管理。
- 每个物理步只为机关接触采样一次角色碰撞框。先处理微光、上升气流、补给、光继和棱镜，再更新存档点、锚点与弹簧。抵达终点后本步不再判定伤害。
- 正式攀登与练习共用 `resetRunState` 和 `settleRoom`。训练跳转一旦接管结算，本次更新立即返回。航线的 80 毫秒等待时间随游戏模拟推进，暂停时也会冻结。
- 手感校准由物理更新记录动作和延迟，训练模块根据项目要求判定。清空历史统计不改变本次尝试的失误与无伤资格。
- 本地进度由 [progress.mjs](../public/modules/systems/progress.mjs) 合并并排队写入。单房最佳时间和对应的回放轨迹一起更新。[archive.mjs](../public/modules/systems/archive.mjs) 负责导入、导出和备份恢复。替换成功后取消旧进度尚未触发的云同步。
- 在支持 Web Locks 的环境中，进度更新与存档替换共用一把锁。更新时从最新记录合并计数和成绩。存档替换前先记录旧值，写入中断时尝试回滚，未完成的恢复在下一次启动时重试。无法使用本地存储时，本次游玩仍可继续，刷新后可能丢失未保存的进度。

## 修改与验证

| 修改范围 | 首先验证 |
| --- | --- |
| 跳跃、冲刺、碰撞或机关 | `node tools/check-player-physics.mjs`、`node tools/check-gameplay.mjs` 和十房 WebKit 回放 |
| 训练切换、手感校准 | `npm run state-check`，再用后台 WebKit 验证面板中断与恢复 |
| 进度、回放与备份 | `node tools/check-storage.mjs` 和 `node tools/check-cloud-save.mjs` |
| 背景、机关外观与反馈 | 使用同一条输入回放，核对地形边缘、角色位置、收集结果和减少动态效果模式 |

完整流程见[质量门](QUALITY_GATES.md)和[试玩协议](PLAYTEST_PROTOCOL.md)。

## 删除策略

检查运行时导入、动态资源路径、服务器白名单、工具与工作流后再删除文件。关卡插画、回放夹具、许可证和已提交的快照各有独立消费者。维护工具的调整用快照导出和完整质量检查验证，游戏资源的调整还需核对实际绘制。[维护工具](../tools/README.md)
