import {
  TILE
} from "../game/player-physics.mjs?v=20261213-p344";

export const LOGICAL_W = 960;
export const LOGICAL_H = 544;
export const W = LOGICAL_W;
export const H = LOGICAL_H;
export const VIEW_COLS = 30;
export const ROWS = 17;
export const JUMP = 515;
export const WALL_JUMP_X = 330;
export const DASH_SPEED = 585;
export const DASH_TIME = 0.135;
export const COYOTE_TIME = 0.12;
export const JUMP_BUFFER_TIME = 0.13;
export const DASH_BUFFER_TIME = 0.13;
export const DASH_AIM_MEMORY = 0.085;
export const SPARK_HOP_WINDOW = 0.11;
export const SPARK_HOP_X = 345;
export const SPARK_HOP_Y = 430;
export const WALL_SPARK_X_MULT = 1.08;
export const PRISM_SPARK_MULT = 1.12;
export const WALL_NEUTRAL_X = 230;
export const WALL_CLIMB_X = 170;
export const WALL_JUMP_LOCK_TIME = 0.09;
export const WALL_COYOTE_TIME = 0.12;
export const UPDRAFT_FORCE = 2150;
export const UPDRAFT_RISE_SPEED = 500;
export const PRISM_RESET_TIME = 4.8;
export const OVERDRIVE_TIME = 1.05;
export const OVERDRIVE_DASH_MULT = 1.12;
export const JUMP_CUT_MULTIPLIER = 0.56;
export const DEATH_RETRY_TIME = 0.22;
export const DASH_HITSTOP = 0.018;
export const DEATH_HITSTOP = 0.035;
export const FIXED_PHYSICS_STEP = 1 / 120;
export const MAX_PHYSICS_FRAME = 0.1;
export const MAX_PHYSICS_STEPS = 12;
export const REFILL_RESET_TIME = 3.2;
export const RELAY_RESET_TIME = 4.2;
export const RELAY_TRIGGER_SPEED = 390;
export const RELAY_CHAIN_TIME = 1.35;
export const PATH_SAMPLE_INTERVAL = 0.045;
export const RECENT_PATH_SECONDS = 1.55;
export const MAX_ROOM_PATH_POINTS = 420;
export const SPLIT_POPUP_TIME = 1.25;
export const FOCUS_POPUP_TIME = 1.35;
export const GAME_TIP_TIME = 4.8;
export const FOCUS_RESET_CONFIRM_MS = 2200;
export const FEEL_CUE_TIME = 0.72;
export const ROUTE_CUE_TIME = 3.8;
export const MASTERY_POPUP_TIME = 1.8;
export const ACTION_PULSE_TIME = 0.22;
export const FLOW_DECAY_TIME = 1.9;
export const FLOW_DECAY_RATE = 38;
export const NEAR_MISS_COOLDOWN = 0.48;
export const ECHO_RECALL_COOLDOWN = 0.32;
export const ROOM_INTRO_TIME = 1.2;
export const FIRST_GAP_LANDING_X = 14 * TILE;
export const CHAPTER_RAMP_INTRO_TIME = 2.1;
export const CHAPTER_RAMP_ROOMS = new Set([6, 7]);
export const RESPAWN_RECOVERY_TIME = 0.34;
export const RESPAWN_SAFE_RADIUS = 96;
export const ECHO_LESSON_TIME = 3.2;
export const CHAPTER_TRANSITION_TIME = 1.8;
export const SUMMIT_REVEAL_TIME = 2.25;
export const CURRENT_PATH_DRAW_POINTS = 90;
export const SPRING_APEX_WINDOW = 0.62;
export const SPRING_APEX_SPEED = 150;
export const DASH_AIM_PREVIEW_LENGTH = 58;
export const DASH_AIM_PREVIEW_MIN_ALPHA = 0.24;
export const GAME_TIP_CLASSES = ["death", "storage", "lumen", "display"];
export const FLOW_CHALLENGE_TARGET = 900;

export const ASSIST_SPEED = 0.85;
export const LONG_TERM_CHALLENGES = [
  { id: "clear", label: "首登顶", goal: "完成一次完整路线", kind: "run", mode: "clean" },
  { id: "clean", label: "全 Clean", goal: "每房至少一次无失误", kind: "clean", mode: "clean" },
  { id: "pace", label: "全 S", goal: "每房 PB 达到 S 节奏", kind: "pace", mode: "pace" },
  { id: "style", label: "全 Style", goal: "每房完成类型挑战", kind: "style", mode: "style" },
  { id: "expert", label: "全 Expert", goal: "每房证明高手线", kind: "expert", mode: "expert" },
  { id: "nodeath", label: "零失误登顶", goal: "完整通关且失误数为 0", kind: "nodeath", mode: "clean" },
  { id: "flow", label: "整局 Flow", goal: `完整路线 Flow 达到 ${FLOW_CHALLENGE_TARGET}`, kind: "flow", mode: "pace" },
  { id: "lumens", label: "全微光", goal: "完整路线带回全部微光", kind: "lumens", mode: "expert" }
];
export const palette = {
  skyTop: "#273b59",
  skyMid: "#5b7084",
  skyLow: "#b4917f",
  rock: "#455f74",
  rockDark: "#30465b",
  rockLight: "#8298a8",
  snow: "#eaf4f4",
  hot: "#ef6f78",
  gold: "#f4c66d",
  green: "#91d7a5",
  cyan: "#7fc4d7",
  ink: "#f4f2ea"
};
export const CANVAS_PANEL_BG = "rgba(211,224,216,0.74)";
export const CANVAS_PANEL_STROKE = "rgba(60,88,96,0.18)";
export const CANVAS_PANEL_INK = "rgba(36,58,68,0.9)";
export const CANVAS_PANEL_MUTED = "rgba(48,72,80,0.68)";
export const LUMEN_NAMES = ["松灯种", "铜提灯", "翼风铃", "霜星花"];
