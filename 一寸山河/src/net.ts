// B-08 围三阙一（收网）
// 三条硬约束：
//  1) 每个脉冲有独立生命周期，新脉冲只能进空槽或排队，绝不替换未闭合的旧脉冲（坑 #3）；
//  2) 半径封顶 340，加成走乘法（坑 #4）；
//  3) 阙口朝向跟着玩家撤退方向，怪从口子里进来，闭合才收割——这是「退着打」的手感来源。
namespace L1 {
  export interface Fx {
    hitstop: number;      // 命中停顿（秒），由宿主消费；模拟里忽略
    shake: number;
    flash: number;
    add(kind: string, x: number, y: number, power: number): void;
  }

  export interface NetCtx {
    cfg: GameConfig;
    player: Player;
    enemies: Enemy[];
    tokens: Token[];
    boss: BossState | null;
    dmg: DamageModel;
    fx: Fx;
    t: number;
    weaponLv: number;
    netR: number;
    period: number;
    kill(e: Enemy, source: string): void;
    breakToken(tk: Token): void;
  }

  export class NetSystem {
    pool: Pool<Pulse>;
    timer = 1.2;
    pending = 0;
    spawned = 0;
    closedCount = 0;
    maxConcurrent = 0;
    /** 用于验收：最近一次闭环时的伤害与并发数 */
    lastDmg = 0;

    constructor() {
      this.pool = new Pool<Pulse>(() => ({
        alive: false, slot: 0, x: 0, y: 0, r: 260, gapDir: 0, gapHalf: TUNE.net.gapHalf,
        t: 0, gatherEnd: TUNE.net.gather, closeAt: TUNE.net.gather, life: 1.0,
        dmg: 0, closed: false, lv: 1, harvested: false, charged: false
      }), TUNE.net.maxSlots);
    }

    reset(): void {
      const l = this.pool.list;
      for (let i = 0; i < l.length; i++) if (l[i].alive) this.pool.release(l[i]);
      this.timer = 1.2; this.pending = 0;
      this.spawned = 0; this.closedCount = 0; this.maxConcurrent = 0; this.lastDmg = 0;
    }

    concurrent(): number {
      let n = 0;
      const l = this.pool.list;
      for (let i = 0; i < l.length; i++) if (l[i].alive) n++;
      return n;
    }

    update(dt: number, ctx: NetCtx): void {
      // ---- 发射 ----
      this.timer -= dt;
      if (this.timer <= 0) {
        this.timer += ctx.period;
        this.pending += 1;
        if (this.timer <= 0) this.timer = ctx.period;
      }
      // 排队脉冲：只进空槽，不顶替
      while (this.pending > 0) {
        const p = this.pool.acquire();
        if (!p) break;                    // 槽满就继续排队，下一帧再试
        this.pending -= 1;
        this.initPulse(p, ctx);
        this.spawned += 1;
        const c = this.concurrent();
        if (c > this.maxConcurrent) this.maxConcurrent = c;
      }

      // ---- 推进 ----
      const list = this.pool.list;
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.alive) continue;
        p.t += dt;
        if (p.t < p.gatherEnd) {
          this.gather(p, dt, ctx);
        } else if (!p.closed) {
          p.closed = true;
          this.close(p, ctx);
        } else if (!p.harvested && p.lv >= 4 && p.t >= p.closeAt + TUNE.net.lv4Delay) {
          // Lv4「追收」：不额外加预算，只把闭合那一下没打空的余量再扫一次（harvest 内部两遍分账已覆盖）。
          // 加预算会让单路吞吐变成 2 倍 λ，同屏贴住 N(t) 时杀量就会冲出表。
          p.harvested = true;
          ctx.fx.add("追收", p.x, p.y, 1);
        }
        if (p.t >= p.life) this.pool.release(p);
      }
    }

    private initPulse(p: Pulse, ctx: NetCtx): void {
      const pl = ctx.player;
      const dir = norm(pl.dx, pl.dy);
      p.x = pl.x - dir.x * 70;
      p.y = pl.y - dir.y * 70;
      p.r = ctx.netR;
      p.gapDir = Math.atan2(dir.y, dir.x);
      // Lv5 起双阙：两个口子，单个口子的半角收窄（否则两段弧首尾相接，画出来等于没有阙口）
      p.gapHalf = TUNE.net.gapHalf * (ctx.weaponLv >= 5 ? 0.62 : 1);
      p.t = 0;
      p.gatherEnd = TUNE.net.gather;
      p.closeAt = TUNE.net.gather;
      p.life = TUNE.net.gather + TUNE.net.fade;
      p.closed = false;
      p.lv = ctx.weaponLv;
      p.harvested = false;
      p.charged = false;
      // 用「当下」的所需 DPS 算这一发的账面输出：DPS = dmg / period，恒等于 share × dps_req
      // pulseDamage 按公式带上 powerMul（B-03 的公式口径就是这个），但 L1 只有收网一路，
      // 笔锋乘区若真进吞吐，单路就变成 1.33λ，同屏贴住 N(t) 时杀量直接冲出配置表。
      // 所以这里把它除掉：公式级「尊重乘区」，实战级「按 λ 供能」。
      p.dmg = ctx.dmg.pulseDamage(ctx.cfg, ctx.t, ctx.weaponLv, ctx.period)
        * TUNE.net.sweepEff / (ctx.dmg.powerMul || 1);
    }

    /** 阙口点（怪往这里挤） */
    private gapPoint(p: Pulse, which: number): Vec2 {
      const a = p.gapDir + (which === 1 ? Math.PI : 0);
      return { x: p.x + Math.cos(a) * p.r * 0.72, y: p.y + Math.sin(a) * p.r * 0.72 };
    }

    private gather(p: Pulse, dt: number, ctx: NetCtx): void {
      const dmg = TUNE.net;
      const list = ctx.enemies;
      const gp = this.gapPoint(p, 0);
      const gp2 = this.gapPoint(p, 1);
      // 只往「真的开着的口子」挤：Lv1~Lv4 只有一个阙口，第二口是关着的
      const two = p.lv >= 5;
      const rr = p.r + dmg.pullBand;
      const k = dmg.pullRate * (p.lv >= 2 ? dmg.pullRateLv2 : 1) * dt;
      const slow = p.lv >= 3;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        const d2 = dx * dx + dy * dy;
        if (d2 > rr * rr) continue;
        // 往更近的那个口子挤（单阙时只有 gp）
        const d1 = dist(e.x, e.y, gp.x, gp.y);
        const d2b = two ? dist(e.x, e.y, gp2.x, gp2.y) : Infinity;
        const t = d1 <= d2b ? gp : gp2;
        const n = norm(t.x - e.x, t.y - e.y);
        const pull = k * e.pullMul;
        e.x += n.x * pull;
        e.y += n.y * pull;
        if (slow) e.slowT = 0.45;
      }
    }

    private close(p: Pulse, ctx: NetCtx): void {
      // Lv6「阙合」：先全体拉向中心，再吃 3 倍收割
      if (p.lv >= 6) {
        for (let i = 0; i < ctx.enemies.length; i++) {
          const e = ctx.enemies[i];
          if (!e.alive) continue;
          const d = dist(e.x, e.y, p.x, p.y);
          if (d < p.r + 20) {
            e.x += (p.x - e.x) * 0.35 * e.pullMul;
            e.y += (p.y - e.y) * 0.35 * e.pullMul;
          }
        }
        p.charged = true;
      }
      this.harvest(p, ctx, 1, true);

      // 更筹：只有「可打」阶段才掉血
      if (ctx.boss && ctx.boss.active && !ctx.boss.dead) {
        for (let i = 0; i < ctx.tokens.length; i++) {
          const tk = ctx.tokens[i];
          if (!tk.alive || tk.broken || !tk.vulnerable) continue;
          if (dist(tk.x, tk.y, p.x, p.y) < p.r + tk.r) {
            tk.hp -= p.dmg;
            tk.hitT = 0.15;
            if (tk.hp <= 0) { tk.hp = 0; ctx.breakToken(tk); }
          }
        }
      }

      ctx.fx.shake = 11;
      ctx.fx.hitstop = 0.06;
      ctx.fx.add("close", p.x, p.y, p.r);
      this.closedCount += 1;
    }

    private harvest(p: Pulse, ctx: NetCtx, mul: number, countIntended: boolean): void {
      const d = p.r;
      const list = ctx.enemies;
      // 一发脉冲是「一份预算」，按覆盖到的怪分账——这样 DPS 只会等于配置给的数，
      // 不会因为网里塞了 40 只怪就凭空乘 40 倍（原型的超杀问题就出在这）。
      let wsum = 0;
      const ids: number[] = [];
      const ws: number[] = [];
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        const dd = dist(e.x, e.y, p.x, p.y);
        if (dd > d) continue;
        let w = 1;
        // Lv3 边沿加伤
        if (p.lv >= 3 && dd > d * (1 - TUNE.net.edgeBand)) w *= 1.3;
        // Lv6「阙合」：中心吃 3 倍权重——总量不变，只是把预算往圆心压（分层收割，不额外加预算）
        if (p.lv >= 6 && dd < d * 0.5) w *= TUNE.net.lv6Mul;
        wsum += w;
        ids.push(i);
        ws.push(w);
      }
      const budget = p.dmg * mul;
      if (wsum > 0) {
        const unit = budget / wsum;
        // 第一遍：按权重分账
        let rest = budget;
        const dead: number[] = [];
        for (let j = 0; j < ids.length; j++) {
          const e = list[ids[j]];
          if (!e.alive) continue;
          const want = unit * ws[j];
          const applied = Math.min(e.hp, want);
          rest -= applied;
          e.hp -= applied;
          e.hitT = 0.14;
          ctx.dmg.landed += applied;
          if (e.hp <= 0) dead.push(ids[j]);
        }
        // 第二遍：把「打空的那部分」甩给还活着的——一刀砍在尸体上的力气不能白费，
        // 否则同屏越挤、超杀越多，账面 DPS 达标但杀量只有七成（第一版就栽在这）。
        if (rest > 0.5) {
          let alt = 0;
          for (let j = 0; j < ids.length; j++) {
            const e = list[ids[j]];
            if (e.alive && e.hp > 0) alt += 1;
          }
          if (alt > 0) {
            const per = rest / alt;
            for (let j = 0; j < ids.length; j++) {
              const e = list[ids[j]];
              if (!e.alive || e.hp <= 0) continue;
              const applied = Math.min(e.hp, per);
              e.hp -= applied;
              e.hitT = 0.14;
              ctx.dmg.landed += applied;
            }
          }
          for (let j = 0; j < ids.length; j++) {
            const e = list[ids[j]];
            if (e.alive && e.hp <= 0) ctx.kill(e, "net");
          }
        } else {
          for (let k = 0; k < dead.length; k++) {
            const e = list[dead[k]];
            if (e.alive && e.hp <= 0) ctx.kill(e, "net");
          }
        }
      }
      // 账本记「应输出」，与实际命中分开：漏怪是手感问题，不是管线问题
      if (countIntended) {
        ctx.dmg.add("pulse", budget);
        this.lastDmg = budget;
      }
    }
  }
}
