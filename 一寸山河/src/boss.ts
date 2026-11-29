// B-09 漏刻：4 枚更筹、总窗 45s、有效窗口 30s（4×7.5s）。
// 血量固定 121,440（= 8039 × 30 × 0.5，见 Config.boss.hp_formula），此处不再乘系数。
namespace L1 {
  export interface BossCtx {
    cfg: GameConfig;
    fx: Fx;
    announce(s: string): void;
    onBreak(): void;
  }

  export const TOKEN_POS: Vec2[] = [
    { x: 168, y: 430 }, { x: 582, y: 430 },
    { x: 168, y: 1000 }, { x: 582, y: 1000 }
  ];

  export class BossSystem {
    boss: BossState | null = null;
    tokens: Token[] = [];
    spawned = false;
    windowLeft = 0;
    /** 当前阶段剩余「转筹」时间 */
    transLeft = 0;

    reset(): void {
      this.boss = null;
      this.tokens = [];
      this.spawned = false;
      this.windowLeft = 0;
      this.transLeft = 0;
    }

    spawn(cfg: GameConfig, hpMul: number): void {
      const hpTotal = cfg.boss.hp * hpMul;
      this.spawned = true;
      this.boss = {
        active: true, x: W / 2, y: 286, w: 96, h: 96,
        hp: hpTotal, maxHp: hpTotal, dir: 1,
        window: cfg.boss.phase_window_sec, t: 0,
        phase: 0, phaseT: 0, vulnerable: true,
        broken: 0, hitT: 0, dead: false,
        hpDeclared: cfg.boss.hp, drain: 0, drainT: 0, delay: 0
      };
      this.windowLeft = cfg.boss.phase_window_sec;
      const per = hpTotal / cfg.boss.phase_count;
      this.tokens = [];
      for (let i = 0; i < cfg.boss.phase_count; i++) {
        const pos = TOKEN_POS[i % TOKEN_POS.length];
        this.tokens.push({
          alive: true, x: pos.x, y: pos.y, r: 26,
          hp: per, maxHp: per, phase: i,
          vulnerable: i === 0, hitT: 0, broken: false
        });
      }
      this.transLeft = 0;
    }

    update(dt: number, cfg: GameConfig, ctx: BossCtx): void {
      const b = this.boss;
      if (!b || b.dead) return;

      this.windowLeft -= dt;
      b.t += dt;
      b.phaseT += dt;

      // 本体来回漂
      b.x += b.dir * 26 * dt;
      if (b.x > W - 220) b.dir = -1;
      if (b.x < 220) b.dir = 1;
      if (b.hitT > 0) b.hitT -= dt;

      // 每 10 秒吞 3 秒
      b.drainT += dt;
      if (b.drainT >= 10) {
        b.drainT -= 10;
        b.drain += 3;
        ctx.fx.add("drain", b.x, b.y, 3);
        ctx.announce("漏刻吞去三秒");
      }

      // 阶段：可打 7.5s → 转筹 → 下一枚；碎得快则转得更快。
      // 关键：没碎就重开同一枚，绝不「跳过」。跳过会让四枚里永远有一枚没人打，
      // 结果是 45 秒用完只有 3/4（第一版第二次卡死就是这个原因）。
      if (b.vulnerable) {
        const tk = this.tokens[b.phase];
        if (!tk || tk.broken || b.phaseT >= TUNE.boss.vulnerable) {
          b.vulnerable = false;
          this.transLeft = tk && tk.broken ? 1.2 : TUNE.boss.phaseGap;
          this.setVuln(-1);
          if (tk && !tk.broken) ctx.announce("更筹未碎，再起");
        }
      } else {
        this.transLeft -= dt;
        if (this.transLeft <= 0) {
          this.transLeft = 0;
          const cur = this.tokens[b.phase];
          let idx = -1;
          if (cur && !cur.broken) {
            idx = b.phase;                       // 同一枚再起
          } else {
            // 往后找第一枚没碎的；越过末尾不再回绕（窗口快没了）
            for (let i = b.phase + 1; i < cfg.boss.phase_count; i++) {
              if (!this.tokens[i].broken || this.tokens[i].alive) { idx = i; break; }
            }
            for (let i = 0; i < cfg.boss.phase_count && idx < 0; i++) {
              if (!this.tokens[i].broken) { idx = i; break; }
            }
          }
          if (idx >= 0) {
            const wasIdx = b.phase;
            b.phase = idx;
            b.phaseT = 0;
            b.vulnerable = true;
            this.setVuln(idx);
            if (idx !== wasIdx) ctx.announce("更筹 " + (idx + 1) + "/4 起");
          }
        }
      }

      // 窗口到点：没碎完 = 被戒严
      if (this.windowLeft <= 0 && b.broken < cfg.boss.phase_count) {
        this.windowLeft = 0;
        this.setVuln(-1);
        b.dead = true;
        b.active = false;
      }
    }

    private setVuln(idx: number): void {
      for (let i = 0; i < this.tokens.length; i++) {
        this.tokens[i].vulnerable = i === idx && !this.tokens[i].broken;
      }
    }

    breakToken(tk: Token, cfg: GameConfig, ctx: BossCtx): void {
      const b = this.boss;
      if (!b || tk.broken) return;
      tk.broken = true;
      tk.alive = false;
      b.broken += 1;
      ctx.fx.add("token", tk.x, tk.y, 100);
      ctx.announce("更筹碎 " + b.broken + "/4");
      ctx.onBreak();
      if (b.broken >= cfg.boss.phase_count) {
        b.dead = true;
        b.active = false;
        b.hp = 0;
        return;
      }
      // 碎得快：缩短转筹到 1.2s，让高手能在 20s 内收工
      b.vulnerable = false;
      this.transLeft = 1.2;
      this.setVuln(-1);
    }

    totalHpLeft(): number {
      let s = 0;
      for (let i = 0; i < this.tokens.length; i++) s += this.tokens[i].broken ? 0 : this.tokens[i].hp;
      return s;
    }
  }
}
