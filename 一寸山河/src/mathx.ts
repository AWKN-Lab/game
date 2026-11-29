// 纯数学与随机：不碰 DOM，可在 Node 里跑同一套。
namespace L1 {
  export const W = 750;
  export const H = 1334;
  export const TAU = Math.PI * 2;

  export function clamp(v: number, a: number, b: number): number {
    return v < a ? a : (v > b ? b : v);
  }
  export function lerp(a: number, b: number, k: number): number { return a + (b - a) * k; }
  export function len(x: number, y: number): number { return Math.sqrt(x * x + y * y); }
  export function dist(ax: number, ay: number, bx: number, by: number): number {
    const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy);
  }

  /** 按控制点（秒，值）线性插值；超出末端取末端值。 */
  export function curveAt(x: number, pts: number[][]): number {
    if (x <= pts[0][0]) return pts[0][1];
    for (let i = 0; i < pts.length - 1; i++) {
      if (x <= pts[i + 1][0]) {
        const a = pts[i], b = pts[i + 1];
        return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
      }
    }
    return pts[pts.length - 1][1];
  }

  /** 确定性随机：同一 seed 出同一局，供模拟与复现。mulberry32。 */
  export class Rng {
    private s: number;
    constructor(seed: number) { this.s = (seed >>> 0) || 1; }
    next(): number {
      this.s = (this.s + 0x6D2B79F5) >>> 0;
      let t = this.s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }
    range(a: number, b: number): number { return a + (b - a) * this.next(); }
    int(n: number): number { return Math.floor(this.next() * n); }
    chance(p: number): boolean { return this.next() < p; }
  }

  // ---------- 由配置派生 ----------
  export function hpAt(cfg: GameConfig, s: number): number {
    return cfg.curves.hp_base * Math.pow(cfg.curves.hp_growth, s / 60);
  }
  export function nAt(cfg: GameConfig, s: number): number {
    return curveAt(s, cfg.curves.n_points);
  }
  export function ttkAt(cfg: GameConfig, s: number): number {
    return curveAt(s, cfg.curves.ttk_points);
  }
  /** 设计所需总输出（与表内 dps_req 同式）。 */
  export function dpsRequiredAt(cfg: GameConfig, s: number): number {
    return (nAt(cfg, s) / ttkAt(cfg, s)) * hpAt(cfg, s);
  }
  /** 刷怪率 λ = N / TTK（按时间窗发，不按存量补）。 */
  export function lambdaAt(cfg: GameConfig, s: number): number {
    return nAt(cfg, s) / ttkAt(cfg, s);
  }
  export function xpNeed(cfg: GameConfig, level: number): number {
    return cfg.curves.level_threshold_base * Math.pow(cfg.curves.level_threshold_growth, level - 1);
  }
  /** 第 4 章证分：12 格，双源 2 / 单源 1 / 传闻 0.5 / 空白 0，分母 24，传闻每张 −5。 */
  export function zhengOf(cells: Cells, rumorsUsed: number, cfg: GameConfig): number {
    const st = cfg.scoring.score_by_state;
    const pts = cells.dual * st.dual + cells.single_tagged * st.single_tagged
      + cells.rumor * st.rumor + cells.blank * st.blank;
    const z = pts / cfg.scoring.denominator * 100 - cfg.scoring.rumor_penalty * rumorsUsed;
    return Math.max(0, Math.round(z * 10) / 10);
  }
  export function tierOf(zheng: number, cfg: GameConfig): string {
    const tiers = cfg.scoring.tiers;
    for (let i = 0; i < tiers.length; i++) {
      if (zheng >= tiers[i].min_zheng && Math.abs(0) <= tiers[i].abs_t_max) return tiers[i].id;
    }
    return tiers[tiers.length - 1].id;
  }
  /** 归一化向量，不混用像素与比例（对应「控制点单位错」那个坑）。 */
  export function norm(x: number, y: number): Vec2 {
    const l = len(x, y);
    if (l < 1e-6) return { x: 0, y: 0 };
    return { x: x / l, y: y / l };
  }
  export function wrapAngle(a: number): number {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }
  export function angleDiff(a: number, b: number): number { return Math.abs(wrapAngle(a - b)); }
}
