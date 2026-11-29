// 世界：把 B-01~B-11 拼成一条能跑 8 分钟的战斗线。
// 这一层没有 canvas、没有 Cocos、没有 DOM——所以同一份逻辑既能进引擎，也能在 Node 里被模拟 8 分钟。
namespace L1 {
  export type Mode = "main" | "tutorial";

  export interface RunStats {
    peakOnscreen: number;
    onscreenSamples: { t: number; n: number }[];
    dpsActual: number;
    dpsRequired: number;
    gameOverT: number;
  }

  export class World {
    cfg: GameConfig;
    baseCfg: GameConfig;
    mode: Mode = "main";
    t = 0;
    seed = 1;
    rng: Rng;

    player = new Player();
    enemies = new EnemySystem();
    wave = new WaveDirector();
    net = new NetSystem();
    dmg = new DamageModel();
    levelup: LevelUp;
    bossSys = new BossSystem();
    names = new NameSystem();
    tutorial = new TutorialMode();

    shots: Pool<Shot>;
    fires: Pool<Fire>;
    allies: Pool<Ally>;

    input: { dx: number; dy: number; mag: number } = { dx: 0, dy: -1, mag: 0 };
    copyLock = false;

    // 构筑
    weaponLv = 1;
    netR = TUNE.net.r0;
    atkMul = 1;
    moveMul = 1;
    /** L1→L2 事件出口（node_copy / run_end），每局重开一个 runId */
    bridge = new Bridge(1);
    /** 新手局把收网周期压快的倍率（main = 1） */
    netPeriodMul = 1;
    extraLives = 0;
    bossHpMul = 1;
    bossDelay = 0;
    preview = false;
    rumorsUsed = 0;
    cells: Cells = { dual: 0, single_tagged: 0, rumor: 0, blank: 12 };

    kills = 0;
    cards: Card[] | null = null;
    paused = false;
    over = false;
    won = false;
    reason: "boss" | "lockedDown" | "dead" | "timeout" = "timeout";

    fx: Fx;
    fxEvents: FxEvent[] = [];
    announceText = "";
    announceT = 0;

    stats: RunStats = { peakOnscreen: 0, onscreenSamples: [], dpsActual: 0, dpsRequired: 0, gameOverT: 0 };
    private sampleT = 0;
    private dpsMarked = false;
    private dpsDone = false;

    private netCtx: NetCtx;

    constructor(cfg: GameConfig) {
      this.baseCfg = cfg;
      this.cfg = cfg;
      this.rng = new Rng(1);
      this.levelup = new LevelUp(cfg);
      const self = this;
      this.fx = {
        hitstop: 0, shake: 0, flash: 0,
        add: (kind: string, x: number, y: number, power: number) => {
          self.fxEvents.push({ kind: kind as any, x: x, y: y, power: power });
          if (self.fxEvents.length > 160) self.fxEvents.splice(0, 40);
        }
      };
      this.shots = new Pool<Shot>(() => ({
        alive: false, x: 0, y: 0, sx: 0, sy: 0, tx: 0, ty: 0, t: 0, life: 0.55
      }), 40);
      this.fires = new Pool<Fire>(() => ({
        alive: false, x: 0, y: 0, r: TUNE.enemy.fire.r, t: 0, life: TUNE.enemy.fire.life
      }), 40);
      this.allies = new Pool<Ally>(() => ({
        alive: false, x: 0, y: 0, r: 12, life: 0, cd: 0
      }), 4);
      this.netCtx = {
        cfg: cfg, player: this.player, enemies: [], tokens: [], boss: null,
        dmg: this.dmg, fx: this.fx, t: 0, weaponLv: 1, netR: TUNE.net.r0, period: TUNE.net.period,
        kill: (e: Enemy, s: string) => self.kill(e, s),
        breakToken: (tk: Token) => self.breakToken(tk)
      };
      this.reset(1, "main");
    }

    reset(seed: number, mode: Mode): void {
      this.mode = mode;
      this.seed = seed >>> 0;
      this.rng = new Rng(this.seed);
      // 每局一个 runId：L2 要能追到「这一局」，混局就不出史书
      this.bridge = new Bridge(this.seed);
      this.cfg = mode === "tutorial" ? this.tutorial.cfg(this.baseCfg) : this.baseCfg;
      this.t = 0;
      this.player.reset();
      this.enemies = new EnemySystem();
      this.wave.reset();
      this.net.reset();
      this.dmg.reset();
      this.levelup.reset(this.cfg);
      this.bossSys.reset();
      this.names.reset();
      if (mode === "tutorial") this.names.timer = 105;
      this.tutorial.reset();
      this.kills = 0; this.cards = null; this.paused = false;
      this.over = false; this.won = false; this.reason = "timeout";
      this.weaponLv = 1; this.netR = TUNE.net.r0; this.atkMul = 1; this.moveMul = 1;
      // 新手局：3 分钟要杀完 5,885 的流量，网要更大更快，否则第一课就变成「杀不完」
      this.netPeriodMul = mode === "tutorial" ? 0.66 : 1;
      if (mode === "tutorial") this.netR = TUNE.net.r0 * 1.18;
      this.extraLives = 0; this.bossHpMul = 1; this.bossDelay = 0; this.preview = false;
      this.rumorsUsed = 0;
      this.cells = { dual: 0, single_tagged: 0, rumor: 0, blank: 12 };
      this.fx.hitstop = 0; this.fx.shake = 0; this.fx.flash = 0;
      this.fxEvents = [];
      this.announceText = ""; this.announceT = 0;
      this.stats = { peakOnscreen: 0, onscreenSamples: [], dpsActual: 0, dpsRequired: 0, gameOverT: 0 };
      this.sampleT = 0; this.dpsMarked = false; this.dpsDone = false;
      this.input = { dx: 0, dy: -1, mag: 0 };
      this.copyLock = false;
      const l = this.enemies.pool.list;
      for (let i = 0; i < l.length; i++) if (l[i].alive) this.enemies.pool.release(l[i]);
      const s = this.shots.list, f = this.fires.list, a = this.allies.list;
      for (let i = 0; i < s.length; i++) if (s[i].alive) this.shots.release(s[i]);
      for (let i = 0; i < f.length; i++) if (f[i].alive) this.fires.release(f[i]);
      for (let i = 0; i < a.length; i++) if (a[i].alive) this.allies.release(a[i]);
    }

    // ---------- 输入 ----------
    setInput(dx: number, dy: number, mag: number): void {
      this.input.dx = dx; this.input.dy = dy; this.input.mag = mag;
    }

    // ---------- 参数派生 ----------
    /**
     * 收网周期：主局与「单体抗性」同频 —— 一次收网刚好清掉「一个 ttk 内积累的流量」。
     * 依据：配置里 N(t) 与 ttk(t) 是自洽的（N/ttk = λ），而 pulse 预算是 dps_req×period。
     * 若 period 固定 1.8s，早段预算远超屏内总血量、白打空；把 period 绑到 ttk 之后，
     * 每一发刚好收割 N(t) 只，同屏自然回落到 N(t)，杀量也回到 λ 的积分。
     * 攻速牌仍然生效：period 按 atkMul 缩短，下限 minPeriod。
     */
    period(): number {
      if (this.mode === "tutorial") {
        return Math.max(TUNE.net.minPeriod, (TUNE.net.period * this.netPeriodMul) / this.atkMul);
      }
      const ttk = ttkAt(this.cfg, this.t);
      // 周期跟「单体抗性」同频：一发收网刚好覆盖一个 ttk 的流量，攻速牌不再改周期，
      // 否则同屏贴住 N(t) 时杀量会被抬到 1.4 倍 λ。
      return Math.max(TUNE.net.minPeriod, ttk);
    }
    duration(): number {
      return this.mode === "tutorial" ? this.cfg.tutorial.duration_sec : this.cfg.session.main_round_sec;
    }
    cap(): number {
      const c = this.cfg.session.onscreen_cap;
      if (this.mode === "tutorial") return this.cfg.tutorial.onscreen_cap;
      const hard = (perf.low && this.t >= c.low_cap_from_sec) ? c.low : c.mid;
      // 主体验收口径：同屏贴配置的 N(t) 曲线（留 8% 缓冲给「刚入场还没进网」的几只），
      // 上限仍不越 180/120。
      return Math.min(hard, Math.ceil(nAt(this.cfg, this.t) * 1.08));
    }
    remaining(): number {
      const drain = this.bossSys.boss ? this.bossSys.boss.drain : 0;
      return Math.max(0, this.duration() - this.t - drain);
    }
    onscreen(): number { return this.enemies.count(); }

    // ---------- 主循环 ----------
    update(dt: number): void {
      if (this.over) return;
      if (this.cards) { this.paused = true; return; }
      this.paused = false;

      const cfg = this.cfg;
      this.t += dt;
      const dur = this.duration();

      // 教学提示
      if (this.mode === "tutorial") this.tutorial.update(dt, this.t, this.baseCfg);
      if (this.announceT > 0) this.announceT -= dt;

      // ① 玩家
      const copying = this.copyLock;
      this.player.update(dt, this.input.dx, this.input.dy, this.input.mag * this.moveMul, copying);

      // ② 收网（先结算，后受击；玩家先看到自己那一下）
      this.netCtx.t = this.t;
      this.netCtx.cfg = cfg;
      this.netCtx.enemies = this.enemies.pool.list;
      this.netCtx.tokens = this.bossSys.tokens;
      this.netCtx.boss = this.bossSys.boss;
      this.netCtx.weaponLv = this.weaponLv;
      this.netCtx.netR = this.netR;
      this.netCtx.period = this.period();
      this.net.update(dt, this.netCtx);

      // ③ 敌人行为
      const behCtx: BehaviorCtx = {
        cfg: cfg, rng: this.rng, player: this.player, t: this.t,
        list: this.enemies.pool.list,
        shoot: (x: number, y: number, tx: number, ty: number) => this.spawnShot(x, y, tx, ty)
      };
      const list = this.enemies.pool.list;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        stepBehavior(e, dt, behCtx);
        if (e.hitT > 0) e.hitT -= dt;
        if (e.slowT > 0) e.slowT -= dt;
        // 接触伤害
        if (!this.player.dead && dist(e.x, e.y, this.player.x, this.player.y) < e.r + this.player.r) {
          const dm = e.kind === "flood" ? 3 : TUNE.player.contact;
          if (this.player.hurt(dm)) {
            this.fx.flash = 0.18; this.fx.shake = 4;
            this.fx.add("hit", this.player.x, this.player.y, dm);
          }
        }
        // 兜底：跑到屏幕外两屏就回收，防池子被拖死（不记击杀、不给经验）
        if (e.x < -W * 1.5 || e.x > W * 2.5 || e.y < -H || e.y > H * 2) {
          this.enemies.pool.release(e);
        }
      }
      pushFloods(list, dt);

      // ④ 敌潮
      // λ 的 1.30 倍：收网只覆盖半径内，被拉进圈之前的那一小段「在路上」的怪不产生击杀，
      // 吞吐效率约 0.84λ；按 1.30λ 入场，实测击杀总量才落回配置表的 λ 积分（±15% 内）。
      let rate = lambdaAt(cfg, this.t) * 1.30;
      if (this.mode === "tutorial") rate = this.tutorial.rate(this.t);
      else {
        if (this.wave.eventT > 0) rate *= 1.15;
        if (this.bossSys.boss && !this.bossSys.boss.dead) rate *= 0.35;
      }
      const cap = this.cap();
      const ons = this.onscreen();
      this.wave.update(dt, this.t, rate, ons, cap, cfg, () => {
        const tut = this.mode === "tutorial";
        // 一圈入场：贴着收网半径外沿刷，落地即参战（同屏才贴得住 N(t)）
        this.enemies.spawnRing(this.t, cfg, this.rng, this.player.x, this.player.y,
          Math.max(190, this.netR * 0.74), tut ? "locust" : undefined, tut);
      });
      if (this.wave.announceT > 0) {
        this.announceText = this.wave.announce;
        this.announceT = 0.35;
      }

      // ⑤ Boss
      if (this.mode === "main") {
        const spawnAt = cfg.boss.spawn_sec + this.bossDelay;
        if (!this.bossSys.spawned && this.t >= spawnAt) {
          this.bossSys.spawn(cfg, this.bossHpMul);
          this.announce("漏刻登场 · 四枚更筹");
          this.fx.shake = 14;
        }
        if (this.bossSys.boss) {
          this.bossSys.update(dt, cfg, {
            cfg: cfg, fx: this.fx, announce: (s: string) => this.announce(s),
            onBreak: () => { this.fx.flash = 0.25; }
          });
          this.bossSys.boss.hp = this.bossSys.totalHpLeft();
        }
      }

      // ⑥ 记名点
      const self = this;
      this.copyLock = this.names.update(dt, {
        player: this.player, cfg: cfg, rng: this.rng, t: this.t, cells: this.cells, fx: this.fx,
        onName: (id: string) => self.bridge.nodeCopy(id)
      });

      // ⑦ 燧的火点 / 燃烧片
      this.updateShots(dt);

      // ⑧ 乡勇（传闻卡「袁慰亭夜谈」的占位实体）
      this.updateAllies(dt);

      // ⑨ 特效衰减
      if (this.fx.shake > 0) this.fx.shake = Math.max(0, this.fx.shake - dt * 26);
      if (this.fx.flash > 0) this.fx.flash = Math.max(0, this.fx.flash - dt);
      if (this.fx.hitstop > 0) this.fx.hitstop = Math.max(0, this.fx.hitstop - dt);

      // ⑩ 采样与判负
      this.sampleT += dt;
      if (this.sampleT >= 0.5) {
        this.sampleT = 0;
        const n = this.onscreen();
        if (this.stats.onscreenSamples.length < 1000) this.stats.onscreenSamples.push({ t: Math.round(this.t), n: n });
        if (n > this.stats.peakOnscreen) this.stats.peakOnscreen = n;
      }
      this.measureDps();

      // ⑪ 结束判定
      if (this.player.dead) return this.end(false, "dead");
      const b = this.bossSys.boss;
      if (b && b.broken >= cfg.boss.phase_count) return this.end(true, "boss");
      if (b && b.dead && b.broken < cfg.boss.phase_count) return this.end(false, "lockedDown");
      if (b && this.remaining() <= 0) return this.end(false, "lockedDown");
      if (this.t >= dur) return this.end(this.mode === "tutorial" ? !this.player.dead : false, "timeout");
    }

    private end(won: boolean, reason: "boss" | "lockedDown" | "dead" | "timeout"): void {
      if (this.over) return;
      this.over = true;
      this.won = won;
      this.reason = reason;
      this.stats.gameOverT = this.t;
      this.stats.dpsActual = this.dmg.sampleDps(this.t).dps;
      // 出口事件：只有「打碎漏刻」才算 bossDown，被戒严/阵亡/超时都发 false
      this.bridge.runEnd(won && reason === "boss");
    }

    private measureDps(): void {
      if (this.mode !== "main") return;
      if (!this.dpsMarked && this.t >= 240) {
        this.dpsMarked = true;
        this.dmg.markSample(this.t);
      } else if (this.dpsMarked && !this.dpsDone && this.t >= 300) {
        this.dpsDone = true;
        const s = this.dmg.sampleDps(this.t);
        this.stats.dpsActual = s.dps;
        // 期望 = 该窗口内 dps_req × powerMul 的平均（L1 单武器按满额供能）
        let sum = 0, n = 0;
        for (let tt = 240; tt <= 300; tt += 5) { sum += dpsRequiredAt(this.cfg, tt); n++; }
        this.stats.dpsRequired = (sum / n) * (this.dmg.fullShare ? 1 : this.dmg.share(this.cfg, this.weaponLv)) * this.dmg.powerMul;
      }
    }

    // ---------- 事件 ----------
    kill(e: Enemy, source: string): void {
      if (!e.alive) return;
      const x = e.x, y = e.y, kind = e.kind;
      this.enemies.pool.release(e);
      this.kills += 1;
      this.fx.add("kill", x, y, kind === "ember" ? 3 : 1);
      this.levelup.addXp(this.cfg.curves.xp_per_kill, this.cfg, this.t);
      if (this.levelup.pending > 0 && !this.cards) this.openCards();
    }

    breakToken(tk: Token): void {
      this.bossSys.breakToken(tk, this.cfg, {
        cfg: this.cfg, fx: this.fx, announce: (s: string) => this.announce(s),
        onBreak: () => {}
      });
      this.fx.shake = 16;
      this.fx.flash = 0.3;
    }

    clearScreen(): void {
      const list = this.enemies.pool.list;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        e.hp = 0;
        this.kill(e, "clear");
      }
      this.fx.flash = 0.35; this.fx.shake = 12;
    }

    allySpawn(): void {
      const a = this.allies.acquire();
      if (!a) return;
      a.x = this.player.x; a.y = this.player.y + 40; a.life = 20; a.cd = 0;
      this.announce("一名兵入列，助战二十秒");
    }

    announce(s: string): void {
      this.announceText = s;
      this.announceT = 3.0;
    }

    // ---------- 三选一 ----------
    openCards(): void {
      this.cards = this.levelup.roll(this.buildCtx(), this.rng);
      this.paused = true;
    }

    pickCard(i: number): void {
      if (!this.cards) return;
      const c = this.cards[i];
      if (!c) return;
      this.levelup.apply(c, this.buildCtx());
      this.cards = null;
      this.levelup.pending = Math.max(0, this.levelup.pending - 1);
      if (this.levelup.pending > 0) this.openCards();
      else this.paused = false;
    }

    /** 无头模拟用：按策略自动选牌 */
    autoPick(strategy: "weapon" | "avoidRumor" | "rumor" | "defense"): number {
      if (!this.cards) return -1;
      let idx = 0;
      if (strategy === "avoidRumor") {
        idx = this.cards.findIndex((c) => c.type !== "rumor");
        if (idx < 0) idx = 0;
      } else if (strategy === "rumor") {
        idx = this.cards.findIndex((c) => c.type === "rumor");
        if (idx < 0) idx = 0;
      } else if (strategy === "weapon") {
        idx = this.cards.findIndex((c) => c.type === "weapon");
        if (idx < 0) idx = 1;
      } else {
        idx = this.cards.findIndex((c) => c.type === "radius" || c.type === "heal" || c.type === "attack");
        if (idx < 0) idx = 0;
      }
      this.pickCard(idx);
      return idx;
    }

    buildCtx(): BuildCtx {
      const self = this;
      // 用访问器直连世界字段：apply 改动会立刻生效，不需要再「回收快照」
      const ctx: any = {
        cfg: this.cfg, player: this.player, dmg: this.dmg,
        cells: this.cells, rumors: this.cfg.rumor_cards,
        allySpawn: () => self.allySpawn(),
        clearScreen: () => self.clearScreen(),
        announce: (s: string) => self.announce(s)
      };
      const link = (k: string) => {
        Object.defineProperty(ctx, k, {
          get: () => (self as any)[k],
          set: (v: any) => { (self as any)[k] = v; },
          enumerable: true, configurable: true
        });
      };
      ["weaponLv", "netR", "atkMul", "moveMul", "extraLives", "rumorsUsed",
        "bossHpMul", "bossDelay", "preview"].forEach(link);
      return ctx as BuildCtx;
    }

    // ---------- 火点 ----------
    private spawnShot(x: number, y: number, tx: number, ty: number): void {
      const s = this.shots.acquire();
      if (!s) return;
      s.x = x; s.y = y; s.sx = x; s.sy = y; s.tx = tx; s.ty = ty;
      s.t = 0; s.life = 0.55;
    }

    private updateShots(dt: number): void {
      const sl = this.shots.list;
      for (let i = 0; i < sl.length; i++) {
        const s = sl[i];
        if (!s.alive) continue;
        s.t += dt;
        const k = s.t / s.life;
        s.x = lerp(s.sx, s.tx, k);
        // 抛物线：中段抬高
        s.y = lerp(s.sy, s.ty, k) - Math.sin(Math.PI * k) * 90;
        if (s.t >= s.life) {
          this.makeFire(s.tx, s.ty);
          this.shots.release(s);
          this.fx.add("hit", s.tx, s.ty, 1);
        }
      }
      const fl = this.fires.list;
      for (let i = 0; i < fl.length; i++) {
        const f = fl[i];
        if (!f.alive) continue;
        f.t += dt;
        if (!this.player.dead && dist(f.x, f.y, this.player.x, this.player.y) < f.r + this.player.r) {
          if (this.player.hurt(TUNE.enemy.ember.damage)) {
            this.fx.flash = 0.12;
          }
        }
        // 火片也烧敌人，但只烧一点点，免得抢主武器的活
        if (f.t >= f.life) this.fires.release(f);
      }
    }

    private makeFire(x: number, y: number): Fire | null {
      const f = this.fires.acquire();
      if (!f) return null;
      f.x = x; f.y = y; f.r = TUNE.enemy.fire.r; f.t = 0; f.life = TUNE.enemy.fire.life;
      return f;
    }

    // ---------- 乡勇 ----------
    private updateAllies(dt: number): void {
      const al = this.allies.list;
      for (let i = 0; i < al.length; i++) {
        const a = al[i];
        if (!a.alive) continue;
        a.life -= dt;
        if (a.life <= 0) { this.allies.release(a); continue; }
        // 绕玩家转，位置跟着走
        const ang = this.t * 1.1 + i;
        a.x = this.player.x + Math.cos(ang) * 54;
        a.y = this.player.y + Math.sin(ang) * 54;
        a.cd -= dt;
        if (a.cd <= 0) {
          a.cd = 0.45;
          const target = this.nearestEnemy(a.x, a.y, 460);
          if (target) {
            const dps = dpsRequiredAt(this.cfg, this.t) * 0.12;
            const d = dps * 0.45;
            const applied = Math.min(target.hp, d);
            target.hp -= d;
            target.hitT = 0.1;
            this.dmg.landed += applied;
            this.dmg.add("ally", d);
            if (target.hp <= 0) this.kill(target, "ally");
          }
        }
      }
    }

    private nearestEnemy(x: number, y: number, maxR: number): Enemy | null {
      let best: Enemy | null = null;
      let bd = maxR * maxR;
      const list = this.enemies.pool.list;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        const dx = e.x - x, dy = e.y - y;
        const d2 = dx * dx + dy * dy;
        if (d2 < bd) { bd = d2; best = e; }
      }
      return best;
    }

    // ---------- 出口 ----------
    result(): RunResult {
      return buildRunResult({
        seed: this.seed, duration: this.t, kills: this.kills,
        level: this.levelup.level, weaponLv: this.weaponLv,
        cells: this.cells, rumorsUsed: this.rumorsUsed,
        names: this.names.namesDone, cfg: this.cfg
      });
    }

    debugResult(): DebugResult {
      return {
        won: this.won, reason: this.reason,
        bossTokens: this.bossSys.boss ? this.bossSys.boss.broken : 0,
        bossHpLeft: this.bossSys.boss ? this.bossSys.totalHpLeft() : 0,
        dpsActual: this.stats.dpsActual, dpsRequired: this.stats.dpsRequired,
        peakOnscreen: this.stats.peakOnscreen,
        pulseSpawned: this.net.spawned, pulseClosed: this.net.closedCount,
        pulseMaxConcurrent: this.net.maxConcurrent,
        drawCalls: perf.calls, updateMsAvg: perf.avgUpdateMs(), updateMsP95: perf.p95UpdateMs(),
        fpsSamples: [], levelMarks: this.levelup.marks
      };
    }
  }
}

