// B-12 渲染层：按类型合批，一个类型一条 path；drawcall 计数在这里直接可量。
namespace L1 {
  const C = {
    bg0: "#041133", bg1: "#0b1c46",
    bronze: "#EFBD8A", bronzeDim: "rgba(239,189,138,.32)",
    paper: "#EFE6D2", ink: "#16204a",
    locust: "#8FA36B", flood: "#5C86B0", ember: "#C4623F",
    red: "#B4472F", fire: "#E0703A"
  };

  export interface Part { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; c: string; }

  export class Renderer {
    cv: HTMLCanvasElement;
    ctx: CanvasRenderingContext2D;
    scale = 1;
    dpr = 1;
    /** 安全区（CSS px），刘海屏用 */
    safeTop = 0;
    safeBottom = 0;
    cardRects: { x: number; y: number; w: number; h: number }[] = [];
    parts: Part[] = [];
    private bgGrad: CanvasGradient | null = null;
    private shiftX = 0; shiftY = 0;
    /** 静态层（背景+网格+暗角）只画一次，之后每帧一张 drawImage */
    private staticCv: HTMLCanvasElement | null = null;
    /** HUD + 文书点 10Hz 重绘，战斗帧只 blit 一次 */
    private hudCv: HTMLCanvasElement | null = null;
    private hudCtx: CanvasRenderingContext2D | null = null;
    private hudT = 0;

    constructor(cv: HTMLCanvasElement) {
      this.cv = cv;
      this.ctx = cv.getContext("2d", { alpha: false }) as CanvasRenderingContext2D;
    }

    resize(): void {
      const vw = window.innerWidth, vh = window.innerHeight;
      this.scale = Math.min(vw / W, vh / H);
      this.dpr = Math.min(window.devicePixelRatio || 1, perf.low ? 1 : 2);
      this.cv.width = Math.round(W * this.scale * this.dpr);
      this.cv.height = Math.round(H * this.scale * this.dpr);
      this.cv.style.width = Math.round(W * this.scale) + "px";
      this.cv.style.height = Math.round(H * this.scale) + "px";
      this.bgGrad = null;
      this.staticCv = null;
      this.hudCv = null;
      this.hudCtx = null;
      this.readSafeArea();
    }

    /** 静态层烘焙：渐变底 + 网格 + 暗角，只剩 1 次 drawImage */
    private bakeStatic(): HTMLCanvasElement {
      const c = document.createElement("canvas");
      c.width = this.cv.width; c.height = this.cv.height;
      const g2 = c.getContext("2d") as CanvasRenderingContext2D;
      g2.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, 0, 0);
      const g = g2.createRadialGradient(W / 2, H * 0.55, 90, W / 2, H * 0.55, H * 0.9);
      g.addColorStop(0, C.bg1); g.addColorStop(1, C.bg0);
      g2.fillStyle = g;
      g2.fillRect(-40, -40, W + 80, H + 80);
      g2.beginPath();
      for (let y = 0; y < H; y += 84) { g2.moveTo(0, y); g2.lineTo(W, y); }
      for (let x = 0; x < W; x += 84) { g2.moveTo(x, 0); g2.lineTo(x, H); }
      g2.strokeStyle = "rgba(239,189,138,.055)";
      g2.lineWidth = 1;
      g2.stroke();
      const vg = g2.createRadialGradient(W / 2, H * 0.55, H * 0.42, W / 2, H * 0.55, H * 0.86);
      vg.addColorStop(0, "rgba(4,17,51,0)");
      vg.addColorStop(1, "rgba(2,8,26,.75)");
      g2.fillStyle = vg;
      g2.fillRect(0, 0, W, H);
      this.staticCv = c;
      return c;
    }

    readSafeArea(): void {
      // 用一个小探针读 env(safe-area-inset-*)，比猜机型稳
      let probe = document.getElementById("safe-probe") as HTMLElement;
      if (!probe) {
        probe = document.createElement("div");
        probe.id = "safe-probe";
        probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:0;visibility:hidden;" +
          "padding-top:env(safe-area-inset-top);padding-bottom:env(safe-area-inset-bottom);";
        document.body.appendChild(probe);
      }
      const cs = getComputedStyle(probe);
      this.safeTop = parseFloat(cs.paddingTop) || 0;
      this.safeBottom = parseFloat(cs.paddingBottom) || 0;
    }

    toLocal(clientX: number, clientY: number): Vec2 {
      const r = this.cv.getBoundingClientRect();
      return { x: (clientX - r.left) / this.scale, y: (clientY - r.top) / this.scale };
    }

    // ---------- 主入口 ----------
    draw(w: World, stick: Joystick, debug: boolean): void {
      const ctx = this.ctx;
      ctx.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, 0, 0);
      perf.beginFrame();

      this.drainFx(w);

      const sh = w.fx.shake;
      const sx = sh > 0 ? (Math.random() - 0.5) * sh : 0;
      const sy = sh > 0 ? (Math.random() - 0.5) * sh : 0;
      ctx.save();
      ctx.translate(sx, sy);

      const c0 = this.staticCv || this.bakeStatic();
      ctx.drawImage(c0, 0, 0, W, H);
      perf.call(1);

      this.drawFiresShots(w);
      this.drawEnemies(w);
      this.drawNet(w);
      this.drawBoss(w);
      this.drawParts(w);
      ctx.restore();

      this.drawHudCached(w, debug);
      this.drawStick(stick);

      // 覆盖层（三选一 / 结算 / debug 面板）单独记账：它们是 UI，不是战斗场景的批次
      const battleCalls = perf.calls;
      perf.uiLayer = true;
      if (w.cards) this.drawCards(w);
      if (w.mode === "tutorial" && w.tutorial.promptT > 0) this.drawTutorialPrompt(w);
      if (w.over) this.drawOver(w);
      if (debug) this.drawDebug(w);
      perf.uiCalls = perf.calls - battleCalls;
      perf.uiLayer = false;
      perf.calls = battleCalls;
    }

    // ---------- 背景 ----------
    private drawBg(w: World): void {
      const ctx = this.ctx;
      if (!this.bgGrad) {
        const g = ctx.createRadialGradient(W / 2, H * 0.55, 90, W / 2, H * 0.55, H * 0.9);
        g.addColorStop(0, C.bg1); g.addColorStop(1, C.bg0);
        this.bgGrad = g;
      }
      ctx.fillStyle = this.bgGrad;
      ctx.fillRect(-40, -40, W + 80, H + 80);

      // 网格：一条 path 一次 stroke（合批）
      ctx.beginPath();
      for (let y = 0; y < H; y += 84) { ctx.moveTo(0, y); ctx.lineTo(W, y); }
      for (let x = 0; x < W; x += 84) { ctx.moveTo(x, 0); ctx.lineTo(x, H); }
      ctx.strokeStyle = "rgba(239,189,138,.055)";
      ctx.lineWidth = 1;
      ctx.stroke();
      perf.call(2);
    }

    private drawVignette(w: World): void {
      if (perf.low) return;
      const ctx = this.ctx;
      const g = ctx.createRadialGradient(W / 2, H * 0.55, H * 0.42, W / 2, H * 0.55, H * 0.86);
      g.addColorStop(0, "rgba(4,17,51,0)");
      g.addColorStop(1, "rgba(2,8,26,.75)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
      perf.call(1);
    }

    // ---------- 敌人（按类型合批） ----------
    private drawEnemies(w: World): void {
      const ctx = this.ctx;
      const list = w.enemies.pool.list;
      let locust = 0, flood = 0, ember = 0;

      // 蝗：三角形；蓄力时外层画一圈「要冲了」
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive || e.kind !== "locust") continue;
        if (!locust) {
          ctx.beginPath();
        }
        const k = e.st === "aim" ? 0.82 + 0.18 * Math.min(1, e.t / TUNE.enemy.locust.aim) : 1;
        const r = e.r * k;
        ctx.moveTo(e.x, e.y - r * 1.25);
        ctx.lineTo(e.x + r, e.y + r * 0.85);
        ctx.lineTo(e.x - r, e.y + r * 0.85);
        ctx.closePath();
        locust++;
      }
      if (locust) {
        ctx.fillStyle = w.fx.flash > 0 ? "#A8BC84" : C.locust;
        ctx.fill();
        perf.call(1);
      }

      // 潦：带环的方体，读起来「有体积、慢」
      ctx.beginPath();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive || e.kind !== "flood") continue;
        ctx.moveTo(e.x + e.r, e.y);
        ctx.arc(e.x, e.y, e.r, 0, TAU);
        flood++;
      }
      if (flood) {
        ctx.fillStyle = C.flood;
        ctx.fill();
        perf.call(1);
      }

      // 燧：菱形；蓄火时菱形放大，一次 fill 里读出「要投火了」
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive || e.kind !== "ember") continue;
        const r = e.r, k = e.st === "fire" ? 1 + 0.4 * Math.min(1, e.t / 0.22) : 1;
        ctx.beginPath();
        ctx.moveTo(e.x, e.y - r * 1.4 * k);
        ctx.lineTo(e.x + r * k, e.y);
        ctx.lineTo(e.x, e.y + r * 1.4 * k);
        ctx.lineTo(e.x - r * k, e.y);
        ctx.closePath();
        ember++;
      }
      if (ember) {
        ctx.fillStyle = C.ember;
        ctx.fill();
        perf.call(1);
      }
      // 蓄火预警靠菱形放大自身读出（不再额外画一圈火点，省一条 path）

      // 受击白闪：一条 path 覆盖所有，不加逐个开销
      let hits = 0;
      ctx.beginPath();
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive || e.hitT <= 0) continue;
        ctx.moveTo(e.x + e.r + 2, e.y);
        ctx.arc(e.x, e.y, e.r + 2, 0, TAU);
        hits++;
      }
      if (hits) {
        ctx.fillStyle = "rgba(239,230,210,.28)";
        ctx.fill();
        perf.call(1);
      }
    }

    // ---------- 收网（所有脉冲合成两条 path：开口弧 1 次、闭合环 1 次） ----------
    private drawNet(w: World): void {
      const ctx = this.ctx;
      const list = w.net.pool.list;
      let open = 0, closed = 0;

      // 开口：一条 path 承载所有脉冲的弧段（阙口=缺的那段，本身就是最强的视觉提示）
      ctx.beginPath();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.alive || p.closed) continue;
        const k = Math.min(1, p.t / p.gatherEnd);
        const r = p.r * (0.78 + 0.22 * k);
        const gh = p.gapHalf;
        const gaps = p.lv >= 5 ? 2 : 1;
        if (gaps === 2) {
          // 双阙：两段短弧各自让开两个口子（若沿用「整圈减一个口」，两弧首尾相接=画成整圈）
          const a0 = p.gapDir;
          ctx.moveTo(p.x + Math.cos(a0 + gh) * r, p.y + Math.sin(a0 + gh) * r);
          ctx.arc(p.x, p.y, r, a0 + gh, a0 + Math.PI - gh);
          ctx.moveTo(p.x + Math.cos(a0 + Math.PI + gh) * r, p.y + Math.sin(a0 + Math.PI + gh) * r);
          ctx.arc(p.x, p.y, r, a0 + Math.PI + gh, a0 + TAU - gh);
        } else {
          const a0 = p.gapDir;
          ctx.moveTo(p.x + Math.cos(a0 + gh) * r, p.y + Math.sin(a0 + gh) * r);
          ctx.arc(p.x, p.y, r, a0 + gh, a0 + TAU - gh);
        }
        open++;
      }
      // 玩家圈 + 朝向刻线也进同一条 path：同为青铜描边，合并成一次 stroke
      const pl = w.player;
      ctx.moveTo(pl.x + pl.r, pl.y);
      ctx.arc(pl.x, pl.y, pl.r, 0, TAU);
      ctx.moveTo(pl.x + pl.dx * 10, pl.y + pl.dy * 10);
      ctx.lineTo(pl.x + pl.dx * 34, pl.y + pl.dy * 34);
      ctx.strokeStyle = pl.flash > 0 ? "#FFF3DC" : "rgba(239,189,138,.9)";
      ctx.lineWidth = 4;
      ctx.stroke();
      perf.call(1);

      // 闭合：整圈一亮再淡出，全部脉冲合成一条路径
      ctx.beginPath();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.alive || !p.closed) continue;
        const k = Math.max(0, 1 - (p.t - p.closeAt) / TUNE.net.fade);
        const gr = p.r * (1.02 + 0.06 * (1 - k));
        ctx.moveTo(p.x + gr, p.y);
        ctx.arc(p.x, p.y, gr, 0, TAU);
        closed = Math.max(closed, k);
      }
      if (closed > 0) {
        ctx.globalAlpha = 0.26 * closed;
        ctx.fillStyle = C.bronze;
        ctx.fill();
        ctx.globalAlpha = 1;
        perf.call(1);
      }
    }

    /** 阙口括角：跟着收网半径走，画在 HUD 层（10Hz 重绘，省战斗帧的批次） */
    private drawNetGaps(w: World): void {
      const ctx = this.ctx;
      const list = w.net.pool.list;
      let n = 0;
      ctx.beginPath();
      for (let i = 0; i < list.length; i++) {
        const p = list[i];
        if (!p.alive || p.closed) continue;
        const k = Math.min(1, p.t / p.gatherEnd);
        const r = p.r * (0.78 + 0.22 * k);
        const gh = p.gapHalf;
        const gaps = p.lv >= 5 ? 2 : 1;
        for (let g = 0; g < gaps; g++) {
          const a0 = p.gapDir + (g ? TAU / 2 : 0);
          for (const s of [-1, 1]) {
            const a = a0 + s * gh;
            ctx.moveTo(p.x + Math.cos(a) * (r - 16), p.y + Math.sin(a) * (r - 16));
            ctx.lineTo(p.x + Math.cos(a) * (r + 10), p.y + Math.sin(a) * (r + 10));
          }
        }
        n++;
      }
      if (n) {
        ctx.strokeStyle = "rgba(239,189,138,.34)";
        ctx.lineWidth = 2;
        ctx.stroke();
        perf.call(1);
      }
    }

    // ---------- 火点与弹丸（合成一条 path，一次 fill + 一次 stroke） ----------
    private drawFiresShots(w: World): void {
      const ctx = this.ctx;
      const sl = w.shots.list, fl = w.fires.list;
      let ns = 0, nf = 0;
      ctx.beginPath();
      for (let i = 0; i < sl.length; i++) {
        const s = sl[i];
        if (!s.alive) continue;
        ctx.moveTo(s.x, s.y);
        ctx.arc(s.x, s.y, 5, 0, TAU);
        ns++;
      }
      ctx.fillStyle = "#FFD79A";
      if (ns) ctx.fill();
      /* 火片并进同一条 path 的同一色系：火在这里是「暖光」，不另起第二种颜色 */
      for (let i = 0; i < fl.length; i++) {
        const f = fl[i];
        if (!f.alive) continue;
        const k = Math.max(0, 1 - f.t / f.life);
        ctx.moveTo(f.x + f.r * k, f.y);
        ctx.arc(f.x, f.y, f.r * k, 0, TAU);
        nf++;
      }
      if (nf) {
        ctx.globalAlpha = 0.42;
        ctx.fill();
        ctx.globalAlpha = 1;
      }
      if (ns || nf) perf.call(1);
    }

    // ---------- HUD（10Hz 重绘 + 每帧 blit；顺带把文书点一起烘进 HUD 层） ----------
    private drawHudCached(w: World, debug: boolean): void {
      const ctx = this.ctx;
      const now = performance.now();
      if (!this.hudCv) {
        const c = document.createElement("canvas");
        c.width = this.cv.width; c.height = this.cv.height;
        this.hudCv = c;
        this.hudCtx = c.getContext("2d") as CanvasRenderingContext2D;
        this.hudT = 0;
      }
      if (now - this.hudT > 100) {
        this.hudT = now;
        const hctx = this.hudCtx as CanvasRenderingContext2D;
        hctx.setTransform(1, 0, 0, 1, 0, 0);
        hctx.clearRect(0, 0, this.hudCv.width, this.hudCv.height);
        hctx.setTransform(this.scale * this.dpr, 0, 0, this.scale * this.dpr, 0, 0);
        const keep = this.ctx;
        const keepCalls = perf.calls;
        perf.uiLayer = true;
        this.ctx = hctx;
        this.drawHud(w, debug);
        this.drawNetGaps(w);
        this.drawNodes(w);
        this.drawTokens(w);
        this.ctx = keep;
        perf.uiLayer = false;
        // HUD 是离屏层：它的内部批次不算进战斗帧的「同屏批次」，主画布只认那次 blit
        perf.calls = keepCalls;
      }
      ctx.drawImage(this.hudCv, 0, 0, W, H);
      perf.call(1);
    }

    // ---------- 文书点 ----------
    private drawNodes(w: World): void {
      const ctx = this.ctx;
      const nodes = w.names.nodes;
      let n = 0;
      ctx.beginPath();
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        if (!nd.alive || nd.done) continue;
        const y = nd.y - 12;
        ctx.moveTo(nd.x - 18, y);
        ctx.lineTo(nd.x + 18, y);
        ctx.lineTo(nd.x + 18, y + 24);
        ctx.lineTo(nd.x - 18, y + 24);
        ctx.closePath();
        n++;
      }
      if (!n) return;
      ctx.fillStyle = "rgba(239,230,210,.10)";
      ctx.fill();
      ctx.strokeStyle = "rgba(239,230,210,.75)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      perf.call(2);

      ctx.font = '13px "Songti SC","Noto Serif SC",serif';
      ctx.textAlign = "center";
      for (let i = 0; i < nodes.length; i++) {
        const nd = nodes[i];
        if (!nd.alive || nd.done) continue;
        ctx.fillStyle = "rgba(239,230,210,.9)";
        ctx.fillText(nd.kind === "name" ? "文书" : nd.label, nd.x, nd.y + 3);
        if (nd.dwell > 0) {
          ctx.fillStyle = C.bronze;
          ctx.fillRect(nd.x - 18, nd.y + 16, 36 * (nd.dwell / nd.need), 3);
        }
      }
    }

    // ---------- Boss（本体 1 批次；更筹连同血条进 HUD 层，10Hz 重绘） ----------
    private drawBoss(w: World): void {
      const b = w.bossSys.boss;
      if (!b) return;
      const ctx = this.ctx;
      // 本体：滴漏方块，水面用同一块渐变一次 fill（不再另起一条 path）
      const gg = ctx.createLinearGradient(0, b.y - 48, 0, b.y + 48);
      gg.addColorStop(0, "rgba(180,71,47,.86)");
      gg.addColorStop(0.52, "rgba(180,71,47,.86)");
      gg.addColorStop(0.54, "rgba(92,134,176,.72)");
      gg.addColorStop(1, "rgba(92,134,176,.5)");
      ctx.beginPath();
      ctx.rect(b.x - 48, b.y - 48, 96, 96);
      ctx.fillStyle = gg;
      ctx.fill();
      perf.call(1);
      // 「漏」字与更筹一起放 HUD 层
    }

    /** 更筹：方块 + 可打光环 + 血条（画在 HUD 层） */
    private drawTokens(w: World): void {
      const b = w.bossSys.boss;
      if (!b) return;
      const ctx = this.ctx;
      const tk = w.bossSys.tokens;
      // 字先画（本体「漏」+ 每枚「更」）
      ctx.textAlign = "center";
      ctx.fillStyle = C.paper;
      ctx.font = '26px "Songti SC","Noto Serif SC",serif';
      ctx.fillText("漏", b.x, b.y + 4);
      let squares = 0, rings = 0, bars = 0;
      ctx.beginPath();
      for (let i = 0; i < tk.length; i++) {
        const t = tk[i];
        if (t.broken) continue;
        ctx.rect(t.x - 22, t.y - 22, 44, 44);
        squares++;
      }
      if (squares) {
        ctx.fillStyle = "rgba(180,71,47,.72)";
        ctx.fill();
        perf.call(1);
      }
      ctx.beginPath();
      ctx.strokeStyle = "rgba(239,189,138,.55)";
      ctx.lineWidth = 2;
      for (let i = 0; i < tk.length; i++) {
        const t = tk[i];
        if (t.broken || !t.vulnerable) continue;
        const r = 30 + Math.sin(w.t * 5) * 3;
        ctx.moveTo(t.x + r, t.y);
        ctx.arc(t.x, t.y, r, 0, TAU);
        rings++;
      }
      if (rings) { ctx.stroke(); perf.call(1); }
      ctx.fillStyle = "rgba(0,0,0,.45)";
      for (let i = 0; i < tk.length; i++) {
        const t = tk[i];
        if (t.broken) continue;
        ctx.fillRect(t.x - 24, t.y - 34, 48, 4);
        bars++;
      }
      for (let i = 0; i < tk.length; i++) {
        const t = tk[i];
        if (t.broken) continue;
        ctx.fillStyle = C.red;
        ctx.fillRect(t.x - 24, t.y - 34, 48 * (t.hp / t.maxHp), 4);
      }
      perf.call(2);
      ctx.font = '15px "Songti SC","Noto Serif SC",serif';
      for (let i = 0; i < tk.length; i++) {
        const t = tk[i];
        if (t.broken) continue;
        ctx.fillStyle = t.vulnerable ? C.paper : "rgba(239,230,210,.35)";
        ctx.fillText("更", t.x, t.y + 5);
      }
    }

    // ---------- 玩家 / 乡勇 ----------
    private drawPlayer(w: World): void {
      const p = w.player;
      const ctx = this.ctx;
      ctx.save();
      if (!perf.low) { ctx.shadowColor = C.bronze; ctx.shadowBlur = 16; }
      // 一条 path：外圈实心 + 朝向刻线，一次 fill/stroke 都不拆
      ctx.strokeStyle = p.flash > 0 ? "#FFF3DC" : C.bronze;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(p.x + p.r, p.y);
      ctx.arc(p.x, p.y, p.r, 0, TAU);
      ctx.moveTo(p.x + p.dx * 10, p.y + p.dy * 10);
      ctx.lineTo(p.x + p.dx * 34, p.y + p.dy * 34);
      ctx.stroke();
      ctx.restore();
      perf.call(1);
    }

    private drawAllies(w: World): void {
      const al = w.allies.list;
      let n = 0;
      const ctx = this.ctx;
      ctx.beginPath();
      for (let i = 0; i < al.length; i++) {
        const a = al[i];
        if (!a.alive) continue;
        ctx.moveTo(a.x + a.r, a.y);
        ctx.arc(a.x, a.y, a.r, 0, TAU);
        n++;
      }
      if (n) {
        ctx.fillStyle = "#C8B27A";
        ctx.fill();
        perf.call(1);
      }
    }

    // ---------- 粒子（乡勇一并画进同一条 path，省一次 fill） ----------
    private drainFx(w: World): void {
      const ev = w.fxEvents;
      for (let i = 0; i < ev.length; i++) {
        const e = ev[i];
        if (e.kind === "kill") {
          const n = perf.low ? 2 : 4;
          for (let k = 0; k < n; k++) {
            const a = Math.random() * TAU, sp = 60 + Math.random() * 90;
            this.parts.push({
              x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              life: 0.35 + Math.random() * 0.3, max: 0.65, r: 1.6 + Math.random() * 2,
              c: C.bronze
            });
          }
        } else if (e.kind === "close") {
          const n = perf.low ? 6 : 14;
          for (let k = 0; k < n; k++) {
            const a = Math.random() * TAU, sp = 120 + Math.random() * 160;
            this.parts.push({
              x: e.x + Math.cos(a) * e.power, y: e.y + Math.sin(a) * e.power,
              vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              life: 0.4, max: 0.4, r: 2.4, c: "#F6D9A8"
            });
          }
        } else if (e.kind === "token") {
          for (let k = 0; k < 20; k++) {
            const a = Math.random() * TAU, sp = 100 + Math.random() * 220;
            this.parts.push({
              x: e.x, y: e.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
              life: 0.7, max: 0.7, r: 3, c: C.ember
            });
          }
        } else if (e.kind === "drain") {
          this.parts.push({ x: e.x, y: e.y, vx: 0, vy: -40, life: 1.2, max: 1.2, r: 4, c: "#8FB3D8" });
        } else if (e.kind === "pickup") {
          this.parts.push({ x: e.x, y: e.y, vx: 0, vy: -50, life: 0.9, max: 0.9, r: 4, c: C.paper });
        }
      }
      ev.length = 0;
      if (this.parts.length > 320) this.parts.splice(0, this.parts.length - 320);
    }

    private drawParts(w: World): void {
      const dt = 1 / 60;
      const ps = this.parts;
      const ctx = this.ctx;
      let n = 0;
      ctx.beginPath();
      // 乡勇（同盟小兵）与粒子同色系，合进同一条 path、同一次 fill
      const al = w.allies.list;
      for (let i = 0; i < al.length; i++) {
        const a = al[i];
        if (!a.alive) continue;
        ctx.moveTo(a.x + a.r, a.y);
        ctx.arc(a.x, a.y, a.r, 0, TAU);
        n++;
      }
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i];
        p.x += p.vx * dt; p.y += p.vy * dt;
        p.vx *= 0.92; p.vy *= 0.92;
        p.life -= dt;
        if (p.life <= 0) { ps.splice(i, 1); continue; }
        ctx.moveTo(p.x + p.r, p.y);
        ctx.arc(p.x, p.y, p.r, 0, TAU);
        n++;
      }
      if (n) {
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = "#C8B27A";
        ctx.fill();
        ctx.globalAlpha = 1;
        perf.call(1);
      }
    }

    // ---------- 摇杆 ----------
    private drawStick(stick: Joystick): void {
      if (!stick.active) return;
      const ctx = this.ctx;
      ctx.save();
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = C.bronze;
      ctx.lineWidth = 2;
      const knobR = TUNE.stick.knobR;
      const tx = stick.ox + stick.dx * knobR * Math.max(0.25, stick.mag);
      const ty = stick.oy + stick.dy * knobR * Math.max(0.25, stick.mag);
      // 底圈与拇指头合成一条 path、一次描边
      ctx.beginPath();
      ctx.arc(stick.ox, stick.oy, TUNE.stick.ringR, 0, TAU);
      ctx.moveTo(tx + 16, ty);
      ctx.arc(tx, ty, 16, 0, TAU);
      ctx.stroke();
      ctx.restore();
      perf.call(1);
    }

    // ---------- HUD ----------
    private drawHud(w: World, debug: boolean): void {
      const ctx = this.ctx;
      const top = this.safeTop / this.scale;
      const g = ctx.createLinearGradient(0, 0, 0, 205 + top);
      g.addColorStop(0, "rgba(4,17,51,.94)");
      g.addColorStop(1, "rgba(4,17,51,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, 205 + top);
      perf.call(1);

      const y0 = 34 + top;
      const rem = w.remaining();
      const mm = Math.floor(rem / 60), ss = Math.floor(rem % 60);
      const clock = (mm < 10 ? "0" : "") + mm + ":" + (ss < 10 ? "0" : "") + ss;
      ctx.textAlign = "left";
      ctx.fillStyle = w.bossSys.boss && !w.bossSys.boss.dead ? "#F0A088" : C.bronze;
      ctx.font = '30px "Songti SC","Noto Serif SC",serif';
      ctx.fillText(clock, 34, y0 + 24);
      ctx.font = '12px "Songti SC","Noto Serif SC",serif';
      ctx.fillStyle = "rgba(239,189,138,.55)";
      ctx.fillText(w.mode === "tutorial" ? "新手局 · 三分钟" : "光绪二十四年 · 京师", 34, y0 + 48);

      // 血
      const hpw = 196;
      ctx.fillStyle = "rgba(255,255,255,.12)";
      ctx.fillRect(34, y0 + 58, hpw, 6);
      ctx.fillStyle = w.player.hp < 60 ? C.red : C.bronze;
      ctx.fillRect(34, y0 + 58, hpw * (w.player.hp / w.player.maxHp), 6);

      ctx.textAlign = "right";
      ctx.fillStyle = "rgba(239,189,138,.78)";
      ctx.font = '14px "Songti SC","Noto Serif SC",serif';
      const z = zhengOf(w.cells, w.rumorsUsed, w.cfg);
      ctx.fillText("证 " + Math.round(z), W - 34, y0 + 6);
      ctx.fillStyle = "rgba(239,189,138,.58)";
      ctx.fillText("收网 Lv" + w.weaponLv + " · " + w.levelup.level + " 级", W - 34, y0 + 28);
      ctx.fillText("阙口 " + Math.round(w.netR) + " · 攻速 " + w.atkMul.toFixed(2) + "×", W - 34, y0 + 48);

      // 经验条
      const xpK = (w.levelup.xp - w.levelup.cum) / w.levelup.need;
      ctx.fillStyle = "rgba(239,189,138,.14)";
      ctx.fillRect(0, y0 + 66, W, 3);
      ctx.fillStyle = "rgba(239,189,138,.65)";
      ctx.fillRect(0, y0 + 66, W * clamp(xpK, 0, 1), 3);

      // 三段证据计数
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,189,138,.34)";
      ctx.font = '12px "Songti SC","Noto Serif SC",serif';
      ctx.fillText("双源 " + w.cells.dual + " · 单源 " + w.cells.single_tagged + " · 传闻 " + w.cells.rumor
        + " · 空白 " + w.cells.blank + " · 记名 " + w.names.namesDone + "/6", W / 2, y0 + 82);

      // Boss 血条 + 四枚更筹进度
      const b = w.bossSys.boss;
      if (b && !b.dead) {
        const bw = W - 120;
        const hpK = Math.max(0, w.bossSys.totalHpLeft() / b.maxHp);
        ctx.fillStyle = "rgba(0,0,0,.45)";
        ctx.fillRect(60, y0 + 96, bw, 8);
        ctx.fillStyle = C.red;
        ctx.fillRect(60, y0 + 96, bw * hpK, 8);
        ctx.textAlign = "left";
        ctx.fillStyle = "rgba(239,189,138,.75)";
        ctx.font = '12px "Songti SC","Noto Serif SC",serif';
        ctx.fillText("漏刻 · 更筹 " + b.broken + "/4 · 窗口 " + Math.max(0, Math.ceil(w.bossSys.windowLeft)) + "s", 60, y0 + 120);
        for (let i = 0; i < 4; i++) {
          const on = i < b.broken;
          const cur = i === b.phase && b.vulnerable;
          ctx.fillStyle = on ? C.bronze : (cur ? "#F0A088" : "rgba(239,189,138,.2)");
          ctx.fillRect(60 + i * 26, y0 + 126, 18, 6);
        }
        perf.call(4);
      }

      // 公告
      if (w.announceT > 0 && w.announceText) {
        ctx.textAlign = "center";
        ctx.globalAlpha = Math.min(1, w.announceT);
        ctx.fillStyle = C.paper;
        ctx.font = '22px "Songti SC","Noto Serif SC",serif';
        ctx.fillText(w.announceText, W / 2, H * 0.30);
        ctx.globalAlpha = 1;
        perf.call(1);
      }

      // 抄录提示
      if (w.copyLock) {
        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(239,189,138,.75)";
        ctx.font = '13px "Songti SC","Noto Serif SC",serif';
        ctx.fillText("抄录中 · 移速 −30%", W / 2, H * 0.72);
        perf.call(1);
      }
    }

    // ---------- 三选一 ----------
    private drawCards(w: World): void {
      const ctx = this.ctx;
      ctx.fillStyle = "rgba(4,17,51,.88)";
      ctx.fillRect(0, 0, W, H);
      ctx.textAlign = "center";
      ctx.fillStyle = C.bronze;
      ctx.font = '22px "Songti SC","Noto Serif SC",serif';
      ctx.fillText("第 " + w.levelup.level + " 级 · 三选一", W / 2, 210);
      ctx.font = '12px "Songti SC","Noto Serif SC",serif';
      ctx.fillStyle = "rgba(239,189,138,.5)";
      ctx.fillText("传闻卡很好用，代价记在史书上", W / 2, 238);

      this.cardRects = [];
      const cards = w.cards as Card[];
      for (let i = 0; i < 3 && i < cards.length; i++) {
        const c = cards[i];
        const x = 44 + i * 234, y = 300, cw = 202, ch = 320;
        this.cardRects.push({ x: x, y: y, w: cw, h: ch });
        const rumor = c.type === "rumor";
        ctx.fillStyle = rumor ? "rgba(46,14,18,.94)" : "rgba(8,22,52,.94)";
        ctx.fillRect(x, y, cw, ch);
        ctx.strokeStyle = rumor ? "rgba(180,71,47,.9)" : "rgba(239,189,138,.55)";
        ctx.lineWidth = rumor ? 2 : 1;
        ctx.strokeRect(x, y, cw, ch);

        ctx.fillStyle = rumor ? "#E2A08B" : C.paper;
        ctx.font = '20px "Songti SC","Noto Serif SC",serif';
        this.wrap(c.title, x + cw / 2, y + 74, cw - 26, 24);
        ctx.fillStyle = "rgba(239,230,210,.84)";
        ctx.font = '13px "Songti SC","Noto Serif SC",serif';
        this.wrap(c.body, x + cw / 2, y + 118, cw - 26, 21);
        if (rumor) {
          ctx.fillStyle = "rgba(226,160,139,.9)";
          ctx.font = '12px "Songti SC","Noto Serif SC",serif';
          this.wrap("传闻 · 来源：" + (c.rumor ? c.rumor.source : "-"), x + cw / 2, y + ch - 82, cw - 24, 18);
          ctx.fillStyle = "rgba(180,71,47,.85)";
          ctx.fillText("采信 → 证 −1", x + cw / 2, y + ch - 26);
        } else {
          ctx.fillStyle = "rgba(239,189,138,.5)";
          ctx.fillText("档案可核", x + cw / 2, y + ch - 26);
        }
        perf.call(5);
      }
    }

    private wrap(txt: string, cx: number, y: number, maxW: number, lh: number): void {
      const ctx = this.ctx;
      let line = "", lines: string[] = [];
      for (let i = 0; i < txt.length; i++) {
        line += txt[i];
        if (ctx.measureText(line).width > maxW) { lines.push(line); line = ""; }
      }
      if (line) lines.push(line);
      for (let i = 0; i < lines.length && i < 4; i++) ctx.fillText(lines[i], cx, y + i * lh);
    }

    private drawTutorialPrompt(w: World): void {
      const ctx = this.ctx;
      const k = Math.min(1, w.tutorial.promptT / 0.6);
      ctx.globalAlpha = k;
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(239,230,210,.92)";
      ctx.font = '17px "Songti SC","Noto Serif SC",serif';
      ctx.fillText(w.tutorial.prompt, W / 2, H * 0.80);
      ctx.globalAlpha = 1;
      perf.call(1);
    }

    // ---------- 结算（只出数字，不出文案） ----------
    private drawOver(w: World): void {
      const ctx = this.ctx;
      ctx.fillStyle = "rgba(4,17,51,.92)";
      ctx.fillRect(0, 0, W, H);
      const r = w.result();
      ctx.textAlign = "center";
      ctx.fillStyle = C.paper;
      ctx.font = '21px "Songti SC","Noto Serif SC",serif';
      const line = w.won ? "漏刻已碎 · 这一页抄完了" : (w.reason === "dead" ? "你倒在第八分钟之前" : "这一页没抄完");
      ctx.fillText(line, W / 2, 430);

      ctx.strokeStyle = C.red;
      ctx.lineWidth = 2.5;
      ctx.strokeRect(W / 2 - 62, 500, 124, 124);
      ctx.fillStyle = C.red;
      ctx.font = '44px "Songti SC","Noto Serif SC",serif';
      ctx.fillText(w.won ? "破" : "缺", W / 2, 578);

      ctx.fillStyle = "rgba(239,230,210,.8)";
      ctx.font = '14px "Songti SC","Noto Serif SC",serif';
      const rows = [
        "杀 " + r.kills + "　级 " + r.level + "　收网 Lv" + r.weaponLv,
        "证 " + r.zheng + "　双源 " + r.cells.dual + " · 单源 " + r.cells.single_tagged
        + " · 传闻 " + r.cells.rumor + " · 空白 " + r.cells.blank,
        "记名 " + r.names + "/6　采信 " + r.rumorsUsed + " 张　用时 " + Math.round(r.duration) + "s"
      ];
      for (let i = 0; i < rows.length; i++) ctx.fillText(rows[i], W / 2, 680 + i * 30);

      ctx.fillStyle = C.bronze;
      ctx.font = '16px "Songti SC","Noto Serif SC",serif';
      ctx.fillText("再走一遍", W / 2, 830);
      ctx.strokeStyle = "rgba(239,189,138,.4)";
      ctx.lineWidth = 1;
      ctx.strokeRect(W / 2 - 80, 800, 160, 44);
      perf.call(6);
    }

    // ---------- 调试面板 ----------
    private drawDebug(w: World): void {
      const ctx = this.ctx;
      const pad = 12;
      const lines = [
        "fps " + perf.fps.toFixed(0) + "  draw " + perf.calls + " (peak " + perf.callsPeak + ") ui " + perf.uiCalls,
        "upd " + perf.avgUpdateMs().toFixed(2) + "ms p95 " + perf.p95UpdateMs().toFixed(2) + "ms",
        "on " + w.onscreen() + "/" + w.cap() + "  peak " + w.stats.peakOnscreen,
        "pulse " + w.net.concurrent() + " spawn " + w.net.spawned + " closed " + w.net.closedCount,
        "dps " + Math.round(w.dmg.sampleDps(w.t).dps) + " / req " + Math.round(dpsRequiredAt(w.cfg, w.t)),
        "rng seed " + w.seed + "  t " + w.t.toFixed(1)
      ];
      ctx.fillStyle = "rgba(0,0,0,.55)";
      ctx.fillRect(pad, H - 128, 430, 112);
      ctx.textAlign = "left";
      ctx.fillStyle = "rgba(200,255,220,.9)";
      ctx.font = '11px ui-monospace,Menlo,Consolas,monospace';
      for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], pad + 8, H - 108 + i * 17);
      perf.call(2);
    }
  }
}
