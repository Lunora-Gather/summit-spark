// Canonical, read-only room content. Keep gameplay state and behavior in the main runtime.

// Source ring and one-way landing, in map cells. Only these rings call a light step.
export const ROOM_LIGHT_STEPS = {
  1: { ringX: 10, ringY: 8, x: 13, y: 9, width: 4 },
  3: { ringX: 5, ringY: 8, x: 10, y: 9, width: 4 },
  4: { ringX: 6, ringY: 9, x: 5, y: 7, width: 3 },
  5: { ringX: 8, ringY: 5, x: 10, y: 7, width: 4 },
  7: { ringX: 6, ringY: 6, x: 9, y: 7, width: 4 },
  9: { ringX: 40, ringY: 4, x: 40, y: 3, width: 3 }
};

export const ROOM_TARGETS = [8.8, 10.0, 12.4, 20.0, 22.0, 25.0, 27.0, 31.0, 33.0, 38.0];

export const ROOM_NAMES = ["\u8d77\u52bf\u5c71\u95e8", "\u5149\u7ee7\u6a2a\u6865", "\u5f39\u7c27\u96fe\u53f0", "\u4e09\u6bb5\u8fde\u9501", "\u68f1\u7ebf\u56de\u73af", "\u65e7\u5cf0\u51fa\u53e3", "\u98ce\u5347\u5ce1\u53e3", "\u68f1\u955c\u957f\u5eca", "\u56de\u58f0\u5ca9\u573a", "\u661f\u9876\u7ec8\u7ebf"];

export const ROOM_TIERS = ["learn", "learn", "learn", "combine", "combine", "combine", "pressure", "pressure", "finale", "finale"];

export const ROOM_CHAPTER_LABELS = ["I · 山门", "I · 山门", "I · 山门", "II · 旧峰", "II · 旧峰", "II · 旧峰", "III · 风峡", "III · 风峡", "IV · 星顶", "IV · 星顶"];

export const ROOM_CHAPTER_INDEXES = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3];

export const CHAPTER_START_ROOMS = [0, 3, 6, 8];

export const CHAPTER_EXPERIENCE = [
    { title: "第一幕 · 山门", vow: "先读懂落点，再相信速度。", focus: "起跳 · 冲刺 · 回收", resolve: "山门的落点，已经成为本能。" },
    { title: "第二幕 · 旧峰", vow: "旧路断开后，把微光连成新路。", focus: "光继 · 折返 · 恢复", resolve: "断开的旧路，被你重新连起。" },
    { title: "第三幕 · 风峡", vow: "风会改变路线，不会替你判断。", focus: "风升 · 碎冰 · 落点", resolve: "你借过风，也守住了判断。" },
    { title: "第四幕 · 星顶", vow: "把此前学会的一切，带到山顶。", focus: "回声 · 超载 · 连续段", resolve: "所有微光，都抵达了山顶。" }
  ];

export const CHAPTER_SURFACE_KINDS = [
  "gate-slate",
  "old-peak",
  "wind-cut",
  "star-etched"
];

export const CHAPTER_SURFACE_FEEDBACK = [
  { kind: "slate-chip", primary: "#dcebf1", accent: "#9fc4cf" },
  { kind: "warm-dust", primary: "#e3c3ad", accent: "#b88979" },
  { kind: "ice-flake", primary: "#eaf7f8", accent: "#a9d9df" },
  { kind: "star-spark", primary: "#fff0b0", accent: "#9fd7df" }
];

export const ROOM_WHISPERS = [
    "向右跳过山隙，落在对岸。",
    "冲过桥头青环，断桥会浮起光阶。",
    "踩下层弹簧，向右接第二级。",
    "沿青环加速，冲开金门。",
    "沿中间岩脊折返，等光台亮起。",
    "踩入口弹簧，落在亮起的光阶上。",
    "借风升高，趁冰面开裂时起跳。",
    "冲过棱镜，再找冰层尽头的实岩。",
    "先点亮回声，再借风上中层。",
    "冲过山顶青环，踏光阶登顶。"
  ];

export const ROOM_SKILLS = [
    ["jump", "dash", "landing"],
    ["dash", "relay", "recover"],
    ["jump", "spring", "pace"],
    ["relay", "chain", "hazard", "gate"],
    ["relay", "route", "recover", "phase"],
    ["relay", "spring", "exit", "gate", "phase"],
    ["wind", "crumble", "landing", "drift"],
    ["overdrive", "relay", "crumble", "wind", "gate", "phase", "drift"],
    ["echo", "overdrive", "crumble", "wind", "phase", "drift"],
    ["finale", "echo", "spring", "wind", "overdrive", "gate", "phase", "drift"]
  ];

export const SKILL_LABELS = {
    jump: "跳跃",
    dash: "冲刺",
    landing: "落点",
    relay: "光继",
    recover: "恢复",
    spring: "弹簧",
    pace: "节奏",
    chain: "连锁",
    hazard: "危险线",
    route: "路线",
    exit: "出口",
    wind: "风",
    crumble: "脆冰",
    echo: "回声",
    overdrive: "棱镜",
    finale: "终点",
    gate: "破门",
    phase: "相位台",
    drift: "巡游晶核"
  };

export const ROOM_GUIDES = [
    "沿小岩阶上行，或跳过下方缺口。走过右侧路标即可出房。",
    "冲过桥头光继，断桥会浮起光阶。踏光取微光，再冲向右侧高台。",
    "踩中下层弹簧后向右移动，接上第二级。留一次冲刺上高台。",
    "冲过青环，借余速破开金门。门后亮起的光阶通往上层，失足可落回下径。",
    "从中棱回身点亮左侧光继，借光阶走上层。下径通往营灯和微光。",
    "出门顺着弹簧跃向青环，光阶会接住你。想走全程，可串起六枚光继与三级弹簧。",
    "踏上脆冰就起跳，顺风升高。遇到巡游晶核，先看虚线再穿过。",
    "入口棱镜可用冲刺激活；脆冰尽头有一段实岩。站稳看清晶核，再选时机上相位台。",
    "先点亮回声并借风落稳中层；后半程越过长脆冰，再等晶核让出路线。",
    "立回声后用弹簧起步，在营灯重整。末段冲过山顶青环，光阶就会接到星顶。"
  ];

export const ROOM_PURPOSES = [
    "跳过第一道山隙，在对岸落稳。",
    "冲过第一枚光继，在桥面落稳后再接第二枚。",
    "踩弹簧向右上方跳，接住第二级弹簧。",
    "穿过光继后留一次冲刺，撞开金门。",
    "从中棱折返，点亮左侧光继，再借光阶上行。",
    "借六枚光继与三级弹簧前进，破门后跳上相位台。",
    "踏上脆冰就起跳，顺风越过晶核的移动路线。",
    "冲过棱镜和脆冰，在实岩上看准晶核的空档。",
    "点亮回声锚点，在中层站稳后越过长冰面。",
    "先点亮回声，再借弹簧上行。过营灯后冲向山顶青环。"
  ];

export const ROOM_ROUTE_LINES = [
    ["安全线：逐个平台稳定落点", "进阶线：每次落地后提前冲刺", "高手线：用 Spark 越过下方危险"],
    ["安全线：两颗光继之间先稳落点", "进阶线：穿过上环，在桥面落稳，再向下环续跃", "高手线：把双光继带到补给前"],
    ["安全线：看准错位双弹簧再分段上升", "进阶线：第一弹簧后短跳切向第二级", "高手线：用 Spark 省掉低位等待"],
    ["安全线：光继分段，破门前留一次冲刺", "进阶线：连锁后直接冲破金纹门", "高手线：带连锁下探微光，再不停顿破门"],
    ["安全线：中棱折返，等相位台亮起再落", "进阶线：光继后踩准两组相位台并保持高度", "高手线：Wall Spark 直切，跳过等待并上探微光"],
    ["安全线：入口弹簧接光阶；六枚光继与三级弹簧可分段探索", "进阶线：破门后借相位台续上弹簧", "高手线：连续穿过六枚光继，借三级弹簧收齐微光"],
    ["安全线：脆冰只借一步，先看晶核轨迹", "进阶线：用风越过晶核移动线", "高手线：风中取微光后贴轨穿过晶核"],
    ["安全线：棱镜、破门分段过，沿脆冰到实岩停脚", "进阶线：过载破门后穿晶核进风", "高手线：Prism Spark 串脆冰并跳过相位等待"],
    ["安全线：点亮回声，落稳中层再分段越过长冰", "进阶线：风接棱镜，踩相位台穿过晶核空档", "高手线：下探微光，召回后贴长冰与晶核轨迹重接"],
    ["安全线：回声开场，营灯后再拆解末段机关", "进阶线：破门接相位台，再借风穿晶核与脆冰", "高手线：早段带回微光，把三拍路线无停顿连到星顶"]
  ];

export const ROOM_STYLE_TRIALS = [
    { kind: "precision", label: "落点精度", goal: "干净落点后用 Spark 越过危险", clean: true, tech: ["spark"], timeScale: 1.55 },
    { kind: "recovery", label: "恢复控制", goal: "双光继之间稳住一次落点", clean: true, tech: ["relayLanding"], timeScale: 1.45 },
    { kind: "timing", label: "弹簧节拍", goal: "串起两级弹簧，在顶点冲刺并用 Spark 省掉等待", clean: true, tech: ["spring", "springApex", "spark"], timeScale: 1.5 },
    { kind: "chain", label: "连锁破门", goal: "把三段光继接到一次冲刺破门", clean: false, tech: ["relayChain", "gate"], timeScale: 1.45 },
    { kind: "route", label: "相位路线", goal: "中棱折返后用 Wall Spark 跳过一次相位等待", clean: true, tech: ["wallSpark", "phase"], timeScale: 1.45 },
    { kind: "exit", label: "长廊节拍", goal: "六枚光继接三级弹簧，借顶点冲刺，破门后落上相位台", clean: true, tech: ["relay", "spring", "springApex", "gatePhaseLanding"], distinct: { relay: 6, spring: 3 }, timeScale: 1.4 },
    { kind: "terrain", label: "轨迹风险", goal: "脆冰只借一步，借风穿过巡游晶核", clean: false, tech: ["crumble", "updraft", "drift"], timeScale: 1.35 },
    { kind: "risk", label: "过载组合", goal: "棱镜过载后破门，并跳过相位等待穿越晶核", clean: false, tech: ["prism", "prismSpark", "crumble", "gate", "phase", "drift"], timeScale: 1.35 },
    { kind: "reading", label: "回声读图", goal: "先建回声锚点，再借相位与晶核空档召回重接", clean: false, tech: ["echo", "recall", "phase", "drift"], timeScale: 1.55 },
    { kind: "endurance", label: "终盘回响", goal: "立回声后把弹簧、光继、风、棱镜与三种新障碍连续收束", clean: false, tech: ["echo", "spring", "springApex", "relay", "updraft", "prism", "crumble", "gate", "phase", "drift"], timeScale: 1.35 }
  ];

export const EXPERT_REQUIREMENTS = [
    ["spark"],
    ["relay"],
    ["spark", "spring", "springApex"],
    ["relayChain", "gate"],
    ["wallSpark", "phase"],
    ["relay", "spring", "springApex", "gate", "phase"],
    ["updraft", "crumble", "drift"],
    ["prism", "prismSpark", "crumble", "updraft", "gate", "phase", "drift"],
    ["echo", "updraft", "prism", "phase", "drift"],
    ["echo", "spring", "springApex", "relay", "updraft", "prism", "crumble", "gate", "phase", "drift"]
  ];

export const EXPERT_REQUIREMENT_LABELS = {
    spark: "Spark",
    wallSpark: "Wall Spark",
    prismSpark: "Prism Spark",
    relay: "光继",
    relayChain: "连锁x3",
    relayLanding: "两环间落地",
    spring: "弹簧",
    springApex: "弹簧顶点",
    updraft: "风",
    prism: "棱镜",
    echo: "回声锚点",
    recall: "召回",
  crumble: "脆冰",
  gate: "破门",
  phase: "相位台",
  gatePhaseLanding: "破门后落上相位台",
  drift: "巡游晶核"
};

export const MECHANIC_FIRST_TOUCH_CUES = {
  relay: { room: 1, title: "光继", detail: "冲过青环可补充冲刺；双刻痕的青环还能唤起光阶" },
  spring: { room: 2, title: "弹簧", detail: "顺势升高，冲刺留给最高点" },
  updraft: { room: 6, title: "风升", detail: "松开下落，让风补回高度" },
  crumble: { room: 6, title: "脆冰", detail: "只借一步，离开后再校正" },
  prism: { room: 7, title: "棱镜过载", detail: "保持方向，下一次冲刺更远" },
  gate: { room: 3, title: "金纹门", detail: "保留冲刺，撞开后不要停" },
  phase: { room: 4, title: "相位台", detail: "亮起时承重，变淡后会穿过" },
  drift: { room: 6, title: "巡游晶核", detail: "先看虚线轨迹，再穿过空档" }
};

export function mechanicFirstTouchCueData(key, options = {}) {
  const {
    seen = null,
    roomFocus = [],
    bestRoomTimes = [],
    cues = MECHANIC_FIRST_TOUCH_CUES
  } = options;
  if (seen?.[key] || !Object.hasOwn(cues, key)) return null;
  const cue = cues[key];
  if (!cue || !Number.isInteger(cue.room) || cue.room < 0) return null;
  const entry = roomFocus[cue.room];
  if (Number(entry?.clears) > 0 || Number(bestRoomTimes[cue.room]) > 0) return null;
  return cue;
}

export const maps = [
    [
      "..............................",
      "..............................",
      "..............................",
      ".........................L....",
      "......................#####...",
      "..............................",
      ".................####.........",
      "..........................R...",
      "............####..............",
      "..............................",
      ".......####...................",
      "....................###.......",
      "........#####.....^^.....#####",
      "................####..........",
      "...####.......................",
      ".S......................^^....",
      "############..############...."
    ],
    [
      "..............................",
      "..............................",
      ".................L............",
      "..............#####...........",
      "..............................",
      ".....####.....................",
      "..........................R...",
      "...............L......####....",
      "..P.......A...................",
      "#####...#####......###........",
      ".........^^^^.................",
      ".........####.....A...........",
      ".......................#######",
      "....####......................",
      "..................^^^^^^......",
      "..................######......",
      "....######################...."
    ],
    [
      "..............................",
      "..............................",
      "....................L.........",
      "...............#######........",
      "..............................",
      "..P.R.........................",
      "######...................#####",
      "..............................",
      "..............................",
      ".............#####............",
      ".......................T.L....",
      ".....####..............####...",
      "..............................",
      "..........^^^^^^..............",
      ".....####.######....T.........",
      ".................#####........",
      "##########################...."
    ],
    [
      ".............................................",
      ".............................................",
      ".......................................####..",
      "...................########.........####.....",
      ".............####................####........",
      "........................................A....",
      ".....###D...............R.......D.......####.",
      "........D......A.....######.....D..####......",
      "..P..A..D.....................JRD............",
      "##########....#####....####...#####.....####.",
      ".............................................",
      "......L......^^^^............................",
      ".............####....A...........####..^.A...",
      "...#######..........#####..............####..",
      "...........####................####..........",
      ".........................####............####",
      "#######################.......###########...."
    ],
    [
      ".............................................",
      ".............................................",
      ".......................................####..",
      ".........######.....................####.....",
      ".....................A...........EEE.........",
      "................#######.................A....",
      ".........####...................####.........",
      "..P.......................R............####.R",
      "#####.........###.....#####...JR..EEE........",
      "......A........#..............####.......####",
      ".......#######.#....................L........",
      "...............######.............######.....",
      "....................^^^^^..............^^....",
      "...........####.....#####.............####...",
      "....A...........................A............",
      "....#####............######...#####......####",
      "#########........############.#########......"
    ],
    [
      ".............................................",
      ".............................................",
      ".......................................####..",
      "...................########........####......",
      "..............####......................A....",
      "........A.......................D............",
      "..........................R.....D..####....R.",
      ".....................######.....D............",
      "..P..T.......A................JR.....EEE.....",
      "#######...#######.............####...........",
      "..................####..................T....",
      "..........A.......A..L.....T........######...",
      "........^^^^.........#######......^^^........",
      "........####......................####.......",
      "......................###..............A.....",
      "........#####.....####...####.#####......####",
      "#################.......##################..."
    ],
    [
      ".............................................",
      ".............................................",
      "......................#####.............####.",
      ".............U.....................K.........",
      ".........#####......................U........",
      "................####............####.........",
      "..........................R...............R..",
      ".......U..............#####.........L..####..",
      ".....CCC......####................CCC........",
      ".....###..........................###...K....",
      ".............U..........A............U.......",
      "#####......CCC##.......C###.............A....",
      ".................####...........###......####",
      "........^^^^..........................^^.....",
      "........####..........U.........JR..####.U...",
      "..P.......................####..####......###",
      "###########################...############..."
    ],
    [
      ".............................................",
      ".............................................",
      ".....................#####..............####.",
      ".................B...........................",
      "..............#####.................####.....",
      ".......####.....................D............",
      "......A.................R.......D...K......R.",
      ".....####............#####......D......####..",
      ".............####..................EEE.......",
      "..P.B..............A..........####........A..",
      "######..CCCCC....CC###...........CCCCCC###...",
      "..............####...............####........",
      "............^^^^........................^^...",
      "............####..U...####L...........####U..",
      "....U..........####......CC.....UJR..........",
      "........####..............####..####......###",
      "##########################....############..."
    ],
    [
      ".............................................",
      ".............................................",
      ".....................#####.............####..",
      ".........####......................K.........",
      "....................####............####.....",
      "......CCC..............B........EEE.......B..",
      "............####...........R............####R",
      "..PM......A.........#####.........A..........",
      "#####....####.................####......K....",
      ".............U......####............U....####",
      ".........#######........CC.........CCCCC.....",
      ".......................A.........####........",
      ".....BL.......^^.......####............^^....",
      "....CCCC....####......CCCC...........####....",
      "...........####.....U...........BJR......U...",
      ".........................####...####......###",
      "#######################.......############..."
    ],
    [
      ".............................................",
      "........................................H....",
      ".............................................",
      ".................#####..............####.....",
      ".............A.......####.......D.......A....",
      "......AL.................R......D...B........",
      ".....CCC...CCC........CCC.......D..CC........",
      "..........####......................####.....",
      "..PM........U..........A........EEE.....K....",
      "#####....CCC##.....#####......####.......####",
      ".................####..............U.........",
      "............^^^^.....................^^......",
      "............####.......B...........####...B..",
      "............####..................CCCC.......",
      ".........A........#####.........A......####..",
      ".........TT...................JRT.........###",
      "#############################################"
    ]
  ];

export const ROOM_ATMOSPHERES = [
    { top: "#294563", mid: "#66869c", low: "#c99b84", back: "#728b9c", midPeak: "#536f86", front: "#354c64", haze: "#b9dde0", rim: "#f0cf79", moon: "#fff0c8" },
    { top: "#20434f", mid: "#52786f", low: "#a89d72", back: "#718e84", midPeak: "#50736c", front: "#324f55", haze: "#9bd2c6", rim: "#b8dda0", moon: "#f4f5df" },
    { top: "#343452", mid: "#685d80", low: "#b9898e", back: "#827690", midPeak: "#645b79", front: "#443f5f", haze: "#ceb5d6", rim: "#f1cb73", moon: "#fff0cb" },
    { top: "#38324f", mid: "#72566f", low: "#c1827b", back: "#8a7080", midPeak: "#6a586f", front: "#493d58", haze: "#daacb8", rim: "#a3d3de", moon: "#fae5d0" },
    { top: "#244750", mid: "#587c76", low: "#a39e78", back: "#749188", midPeak: "#577870", front: "#36565a", haze: "#a5d7c1", rim: "#9fd1da", moon: "#eff5dd" },
    { top: "#443347", mid: "#7b5c6b", low: "#c48473", back: "#96747d", midPeak: "#745765", front: "#4e3f50", haze: "#dfb47b", rim: "#ed9a6e", moon: "#f9e9c4" },
    { top: "#244151", mid: "#527483", low: "#969c86", back: "#738b94", midPeak: "#546f7b", front: "#344d5c", haze: "#a1d0dc", rim: "#acd9ae", moon: "#eef4e7" },
    { top: "#32314e", mid: "#6c5d7a", low: "#a78494", back: "#867687", midPeak: "#645771", front: "#443e59", haze: "#d7b582", rim: "#d99bad", moon: "#f8e9c8" },
    { top: "#24474f", mid: "#5b7d76", low: "#969f80", back: "#7b9589", midPeak: "#5a786d", front: "#385558", haze: "#a9d7bd", rim: "#e9c66d", moon: "#eef5df" },
  { top: "#40304d", mid: "#795972", low: "#c1787a", back: "#956e7d", midPeak: "#725167", front: "#4d394f", haze: "#dc9baa", rim: "#ebbd67", moon: "#fae6cd" }
];

// Non-colliding world-space silhouettes give every room a readable identity
// without adding HUD or menu noise. Coordinates are normalized to the canvas.
export const ROOM_LANDMARKS = [
  { kind: "gate-steps", x: 0.73, y: 0.5, scale: 0.92 },
  { kind: "relay-bridge", x: 0.61, y: 0.47, scale: 0.96 },
  { kind: "mist-springs", x: 0.69, y: 0.44, scale: 0.94 },
  { kind: "triple-link", x: 0.58, y: 0.49, scale: 0.9 },
  { kind: "switchback", x: 0.57, y: 0.47, scale: 1 },
  { kind: "broken-gate", x: 0.66, y: 0.47, scale: 0.98 },
  { kind: "wind-notch", x: 0.57, y: 0.44, scale: 1 },
  { kind: "prism-hall", x: 0.58, y: 0.44, scale: 0.96 },
  { kind: "echo-rings", x: 0.61, y: 0.43, scale: 1 },
  { kind: "summit-mark", x: 0.7, y: 0.4, scale: 1.02 }
];

export const ROUTE_CONTRACTS = [
  {
    id: "stable",
    label: "稳定航线",
    goal: "先补无失误，再处理地形压力",
    steps: [{ index: 1, mode: "clean" }, { index: 4, mode: "clean" }, { index: 6, mode: "style" }]
  },
  {
    id: "tempo",
    label: "节奏航线",
    goal: "弹簧、光继和棱镜连成速度句子",
    steps: [{ index: 2, mode: "pace" }, { index: 5, mode: "pace" }, { index: 7, mode: "style" }]
  },
  {
    id: "summit",
    label: "高手航线",
    goal: "把类型动作推进到终盘 Expert",
    steps: [{ index: 3, mode: "style" }, { index: 8, mode: "expert" }, { index: 9, mode: "expert" }]
  }
];
export const FEEL_REPLAY_FIXTURES = [
  { id: "jump-buffer", label: "落地预跳", room: 1, window: "JUMP_BUFFER_TIME", maxDelay: 0.095, expected: ["jump"], note: "落地前按跳，着地后立即起跳" },
  { id: "coyote-jump", label: "离地起跳", room: 1, window: "COYOTE_TIME", maxDelay: 0.085, expected: ["jump"], note: "走出平台边缘后立刻按跳" },
  { id: "wall-grace", label: "离墙反跳", room: 4, window: "WALL_COYOTE_TIME", maxDelay: 0.082, expected: ["wall"], note: "离开墙面后立刻按跳" },
  { id: "aim-memory-dash", label: "冲刺方向记忆", room: 2, window: "DASH_AIM_MEMORY", maxDelay: 0.07, expected: ["dash"], note: "松开方向键后立即冲刺" },
  { id: "spark-hop", label: "冲刺续跃", room: 1, window: "SPARK_HOP_WINDOW", maxDelay: 0.09, expected: ["spark"], note: "空中冲刺结束时立即按跳" },
  { id: "wall-spark", label: "贴墙续跃", room: 5, window: "SPARK_HOP_WINDOW", maxDelay: 0.085, expected: ["wallSpark"], note: "贴墙冲刺结束后按跳折返" },
  { id: "prism-spark", label: "过载续跃", room: 8, window: "SPARK_HOP_WINDOW", maxDelay: 0.085, expected: ["prismSpark"], note: "穿过棱镜，冲刺结束后按跳" }
];

function deepFreeze(value) {
  if (!value || typeof value !== "object" || Object.isFrozen(value)) return value;
  Object.values(value).forEach(deepFreeze);
  return Object.freeze(value);
}

[
  ROOM_TARGETS,
  ROOM_NAMES,
  ROOM_TIERS,
  ROOM_CHAPTER_LABELS,
  ROOM_CHAPTER_INDEXES,
  CHAPTER_START_ROOMS,
  CHAPTER_EXPERIENCE,
  CHAPTER_SURFACE_KINDS,
  CHAPTER_SURFACE_FEEDBACK,
  ROOM_WHISPERS,
  ROOM_SKILLS,
  SKILL_LABELS,
  ROOM_GUIDES,
  ROOM_PURPOSES,
  ROOM_ROUTE_LINES,
  ROOM_STYLE_TRIALS,
  EXPERT_REQUIREMENTS,
  EXPERT_REQUIREMENT_LABELS,
  MECHANIC_FIRST_TOUCH_CUES,
  maps,
  ROOM_ATMOSPHERES,
  ROOM_LANDMARKS,
  ROUTE_CONTRACTS,
  FEEL_REPLAY_FIXTURES
].forEach(deepFreeze);
