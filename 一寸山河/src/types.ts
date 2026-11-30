// L1 战斗线 · 类型契约
// 这一层不依赖任何引擎：世界坐标固定 750×1334（竖屏），由宿主按比例缩放。
namespace L1 {
  export interface Vec2 { x: number; y: number; }

  // ---------- 配置（与 Config/game_config.v0.1.json 同构，只取 L1 用到的部分） ----------
  export interface CurvesCfg {
    hp_base: number; hp_growth: number;
    n_points: number[][]; ttk_points: number[][];
    xp_per_kill: number; level_threshold_base: number; level_threshold_growth: number;
  }
  export interface WaveCfg {
    t: number; n: number; hp: number; ttk: number; kps: number; dps_req: number; event: string | null;
  }
  export interface WeaponLevelCfg { lv: number; share: number; desc: string; evolve?: boolean; }
  export interface WeaponCfg { id: string; name: string; role: string; levels: WeaponLevelCfg[]; }
  export interface RumorCfg {
    id: string; name: string; source: string; gain: string; cost: { zheng: number; tag: string };
  }
  export interface BossCfg {
    id: string; name: string; spawn_sec: number; hp: number; hp_formula: string;
    phase_count: number; phase_token: string; phase_window_sec: number;
    effective_window_sec: number; name_nodes: number; copy_dwell_sec: number; copy_slow: number;
  }
  export interface TutorialCfg {
    duration_sec: number; onscreen_cap: number; hp_base: number; hp_growth: number;
    ttk_from: number; ttk_to: number;
    beats: { t: number; beat: string }[];
  }
  export interface GameConfig {
    meta: any; session: any; curves: CurvesCfg; waves: WaveCfg[];
    weapons: WeaponCfg[]; rumor_cards: RumorCfg[]; dual_source_events: any[];
    boss: BossCfg; scoring: any; tutorial: TutorialCfg;
    names?: { first_sec: number; gap_sec: number; max_alive: number; doc_first_sec: number; doc_gap_sec: number };
  }

  // ---------- 实体 ----------
  export type EnemyKind = "locust" | "flood" | "ember";

  /** B-04 敌人对象。全部字段预分配，靠 alive 标记复用（对象池）。 */
  export interface Enemy {
    alive: boolean;
    kind: EnemyKind;
    x: number; y: number;
    vx: number; vy: number;
    hp: number; maxHp: number;
    r: number;
    speed: number;
    /** 行为状态机：蝗 aim/dash，潦 crawl，燧 stand/fire */
    st: "aim" | "dash" | "crawl" | "stand" | "fire";
    t: number;
    aimX: number; aimY: number;
    hitT: number;           // 受击白闪剩余秒
    slowT: number;          // 被阙口缓速剩余秒
    pullMul: number;        // 聚怪牵引倍率（潦有击退抗性 → 0.4）
    phase: number;          // 个体相位，避免整群同步
  }

  /** B-08 收网脉冲。独立生命周期，绝不互相覆盖（对应计划里「攻速≥2.4 倍」那个坑）。 */
  export interface Pulse {
    alive: boolean;
    slot: number;
    x: number; y: number;
    r: number;
    gapDir: number;          // 阙口朝向（弧度）
    gapHalf: number;         // 阙口半角
    t: number;               // 已存活秒
    gatherEnd: number;
    closeAt: number;
    life: number;
    dmg: number;
    closed: boolean;
    lv: number;
    harvested: boolean;      // Lv4 追加收割是否已放
    charged: boolean;        // Lv6 阙合：是否已拉向中心
  }

  /** 燧的火点投射物 */
  export interface Shot {
    alive: boolean;
    x: number; y: number;
    sx: number; sy: number;   // 起点
    tx: number; ty: number;   // 落点
    t: number; life: number;
  }

  /** 落地的燃烧片 */
  export interface Fire {
    alive: boolean;
    x: number; y: number; r: number;
    t: number; life: number;
  }

  /** B-10 文书点（记名 / 卷宗） */
  export interface DocNode {
    alive: boolean;
    x: number; y: number; r: number;
    dwell: number; need: number;
    done: boolean;
    kind: "name" | "doc";
    label: string;
    idx: number;
  }

  /** B-09 更筹 */
  export interface Token {
    alive: boolean;
    x: number; y: number; r: number;
    hp: number; maxHp: number;
    phase: number;        // 属于第几阶段
    vulnerable: boolean;
    hitT: number;
    broken: boolean;
  }

  export interface Ally {
    alive: boolean;
    x: number; y: number; r: number;
    life: number; cd: number;
  }

  export interface BossState {
    active: boolean;
    x: number; y: number;
    w: number; h: number;
    hp: number; maxHp: number;
    dir: number;
    window: number;          // 45s 总窗
    t: number;               // 进入后经过
    phase: number;           // 0..3
    phaseT: number;
    vulnerable: boolean;
    broken: number;          // 已碎更筹数
    hitT: number;
    dead: boolean;
    hpDeclared: number;
    drain: number;           // 被吞掉的时间
    drainT: number;
    delay: number;           // 传闻「漏刻」推迟
  }

  // ---------- 三选一 ----------
  export type CardType = "weapon" | "radius" | "attack" | "move" | "heal" | "life" | "rumor";
  export interface Card {
    type: CardType;
    lv?: number;
    /** 同类卡里的具体属性：dmg / atk / move（避免用标题字符串去猜） */
    stat?: "dmg" | "atk" | "move";
    title: string;
    body: string;
    rumor?: RumorCfg;
    effect?: string;         // 传闻卡的即时效果 id
  }

  // ---------- 结果（只向 L2 交付这 10 个字段） ----------
  export interface Cells { dual: number; single_tagged: number; rumor: number; blank: number; }

  export interface RunResult {
    seed: number;
    duration: number;
    kills: number;
    level: number;
    weaponLv: number;
    cells: Cells;
    rumorsUsed: number;
    names: number;
    zheng: number;
    tier: string;
  }

  /** QA / 调参用，不进 RunResult 契约 */
  export interface DebugResult {
    won: boolean;
    reason: "boss" | "lockedDown" | "dead" | "timeout";
    bossTokens: number;
    bossHpLeft: number;
    dpsActual: number;
    dpsRequired: number;
    peakOnscreen: number;
    pulseSpawned: number;
    pulseClosed: number;
    pulseMaxConcurrent: number;
    drawCalls: number;
    updateMsAvg: number;
    updateMsP95: number;
    fpsSamples: number[];
    levelMarks: number[];
  }

  export interface FxEvent {
    kind: "close" | "gather" | "hit" | "kill" | "token" | "drain" | "levelup" | "pickup";
    x: number; y: number;
    power: number;
  }
}
