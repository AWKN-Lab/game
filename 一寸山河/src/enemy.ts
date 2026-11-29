// B-04 敌人基座：生成、池化、血量归一（让「单体血量预算」贴表）。
namespace L1 {
  export class EnemySystem {
    pool: Pool<Enemy>;

    constructor() {
      this.pool = new Pool<Enemy>(() => ({
        alive: false, kind: "locust", x: 0, y: 0, vx: 0, vy: 0,
        hp: 1, maxHp: 1, r: 11, speed: 100,
        st: "aim", t: 0, aimX: 0, aimY: 0,
        hitT: 0, slowT: 0, pullMul: 1, phase: 0
      }), 240);
    }

    /** 三灾出现权重：蝗全程，潦 1:30 起，燧 3:30 起（GDD 3.2） */
    weights(t: number): { locust: number; flood: number; ember: number } {
      return {
        locust: 1,
        flood: t >= UNLOCK.flood ? 0.40 : 0,
        ember: t >= UNLOCK.ember ? 0.20 : 0
      };
    }

    /**
     * 血量按「当下出现权重」归一：先算平均倍率，再把单体倍率除回去。
     * 这样一局的单体血量预算严格贴 hp(t) 曲线，同屏 N 才对得上表。
     */
    hpFor(kind: EnemyKind, t: number, cfg: GameConfig, rng: Rng): number {
      const w = this.weights(t);
      const sum = w.locust + w.flood + w.ember;
      const avg = (w.locust * TUNE.enemy.hpMul.locust + w.flood * TUNE.enemy.hpMul.flood
        + w.ember * TUNE.enemy.hpMul.ember) / sum;
      const base = hpAt(cfg, t) * TUNE.enemy.hpMul[kind] / avg;
      return base * rng.range(0.92, 1.08);
    }

    pickKind(t: number, rng: Rng): EnemyKind {
      const w = this.weights(t);
      const r = rng.next() * (w.locust + w.flood + w.ember);
      if (r < w.locust) return "locust";
      if (r < w.locust + w.flood) return "flood";
      return "ember";
    }

    spawn(kind: EnemyKind, t: number, x: number, y: number, cfg: GameConfig, rng: Rng, plainHp?: boolean): Enemy | null {
      const e = this.pool.acquire();
      if (!e) return null;
      const hp = plainHp ? hpAt(cfg, t) * rng.range(0.95, 1.05) : this.hpFor(kind, t, cfg, rng);
      e.kind = kind;
      e.x = x; e.y = y;
      e.vx = 0; e.vy = 0;
      e.hp = hp; e.maxHp = hp;
      e.hitT = 0; e.slowT = 0;
      e.t = rng.range(0, 0.6);
      e.phase = rng.next();
      e.st = kind === "locust" ? "aim" : (kind === "flood" ? "crawl" : "stand");
      if (kind === "locust") { e.r = TUNE.enemy.locust.r; e.speed = TUNE.enemy.locust.speed; e.pullMul = 1; }
      else if (kind === "flood") { e.r = TUNE.enemy.flood.r; e.speed = TUNE.enemy.flood.speed; e.pullMul = TUNE.enemy.flood.pullMul; }
      else { e.r = TUNE.enemy.ember.r; e.speed = TUNE.enemy.ember.speed; e.pullMul = 0.9; }
      return e;
    }

    /** 只从左右两翼与下方入场，上方留作退路 */
    spawnEdge(t: number, cfg: GameConfig, rng: Rng, kind?: EnemyKind, plainHp?: boolean): Enemy | null {
      const m = TUNE.spawn.margin;
      const k = kind || this.pickKind(t, rng);
      let x = 0, y = 0;
      const side = rng.next();
      if (side < 0.42) { x = -m; y = rng.range(230, H - 40); }
      else if (side < 0.84) { x = W + m; y = rng.range(230, H - 40); }
      else { x = rng.range(30, W - 30); y = H + m; }
      return this.spawn(k, t, x, y, cfg, rng, plainHp);
    }

    /**
     * 在玩家周围一圈（收网半径外沿）入场。
     * 用它的原因：整屏边缘入场时，远端的怪要走上好几秒才进网，同屏数被「在途」虚抬，
     * 同屏曲线就再也贴不上配置的 N(t)。改成一圈入场后，落地即参战，N(t) = 设计值 + 小缓冲。
     */
    spawnRing(t: number, cfg: GameConfig, rng: Rng, px: number, py: number,
              minR: number, kind?: EnemyKind, plainHp?: boolean): Enemy | null {
      const k = kind || this.pickKind(t, rng);
      const a = rng.next() * TAU;
      const r = minR + rng.range(0, 110);
      let x = px + Math.cos(a) * r;
      let y = py + Math.sin(a) * r;
      x = clamp(x, 20, W - 20);
      y = clamp(y, BOUNDS.y0 + 6, H - 20);
      return this.spawn(k, t, x, y, cfg, rng, plainHp);
    }

    count(): number {
      let n = 0;
      const l = this.pool.list;
      for (let i = 0; i < l.length; i++) if (l[i].alive) n++;
      return n;
    }
  }
}
