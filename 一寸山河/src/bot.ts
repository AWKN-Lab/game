// 自动巡航：只用于「快进到某秒」与无头模拟，不参与正式玩法。
// 同一套策略跑模拟与真机快进，保证「模拟里的难度」与「你看到的那一帧」是同一局。
namespace L1 {
  export class AutoPilot {
    wp = 0;
    waypoints: Vec2[] = [
      { x: 150, y: 320 }, { x: 600, y: 320 }, { x: 600, y: 980 }, { x: 150, y: 980 }
    ];
    /** 模拟时的选牌策略 */
    strategy: "weapon" | "avoidRumor" | "rumor" | "defense" = "weapon";
    /** 文书点的追赶半径：默认 260（顺路才抄）；模拟「勤抄」调大即可 */
    docChase = 260;

    reset(): void { this.wp = 0; }

    /** 每帧调用：写 world.input */
    step(w: World, dt: number): void {
      // 有牌就选（模拟里必须自动走完三选一，否则会卡在暂停）
      if (w.cards) w.autoPick(this.strategy);

      const p = w.player;
      let tx = 0, ty = 0, has = false;

      const b = w.bossSys.boss;
      if (b && !b.dead) {
        // 贴着「当前可打」的更筹站，收网才够得着
        let target: Token | null = null;
        for (let i = 0; i < w.bossSys.tokens.length; i++) {
          const tk = w.bossSys.tokens[i];
          if (tk.vulnerable && !tk.broken) { target = tk; break; }
        }
        if (!target) {
          for (let i = 0; i < w.bossSys.tokens.length; i++) {
            const tk = w.bossSys.tokens[i];
            if (!tk.broken) { target = tk; break; }
          }
        }
        if (target) {
          // 站在更筹下方 90px：阙口开在身后，圈刚好盖住更筹
          tx = target.x; ty = target.y + 90; has = true;
        }
      }

      if (!has) {
        // 文书点：人名（双源 2 分）值得追，卷宗（单源 1 分）顺路才抄
        let best: DocNode | null = null, bd = Infinity;
        for (let i = 0; i < w.names.nodes.length; i++) {
          const nd = w.names.nodes[i];
          if (!nd.alive || nd.done) continue;
          const d = dist(nd.x, nd.y, p.x, p.y);
          const reach = nd.kind === "name" ? this.docChase : Math.min(this.docChase, 180);
          if (d < reach && d < bd) { bd = d; best = nd; }
        }
        if (best) { tx = best.x; ty = best.y; has = true; }
      }

      if (!has) {
        tx = this.waypoints[this.wp].x; ty = this.waypoints[this.wp].y;
        if (dist(tx, ty, p.x, p.y) < 90) this.wp = (this.wp + 1) % this.waypoints.length;
      }

      // 排斥力：别被围成球（原型里的核心教训：站着不动会被围死）
      let ax = 0, ay = 0;
      const list = w.enemies.pool.list;
      for (let i = 0; i < list.length; i++) {
        const e = list[i];
        if (!e.alive) continue;
        const dx = p.x - e.x, dy = p.y - e.y;
        const d = len(dx, dy);
        if (d < 1e-3 || d > 210) continue;
        const k = (210 - d) / 210;
        const wgt = e.kind === "flood" ? 1.6 : 1.0;
        ax += dx / d * k * wgt;
        ay += dy / d * k * wgt;
      }
      // 躲火片
      for (let i = 0; i < w.fires.list.length; i++) {
        const f = w.fires.list[i];
        if (!f.alive) continue;
        const dx = p.x - f.x, dy = p.y - f.y;
        const d = len(dx, dy);
        if (d < f.r + 40 && d > 0.01) {
          ax += dx / d * 3;
          ay += dy / d * 3;
        }
      }

      const toT = norm(tx - p.x, ty - p.y);
      // 往目标走，同时被怪群推开：2 : 1 混合
      let mx = toT.x * 2 + ax * 1.0;
      let my = toT.y * 2 + ay * 1.0;
      const n = norm(mx, my);
      if (n.x === 0 && n.y === 0) { w.setInput(0, -1, 0); return; }
      w.setInput(n.x, n.y, 1);
    }
  }

  /** 快进：不渲染，只跑逻辑，用于 ?t= 秒与截图前定位 */
  export function fastForward(w: World, toSec: number, pilot: AutoPilot): void {
    const dt = 1 / 60;
    let guard = 0;
    while (w.t < toSec && !w.over && guard < 60 * 600) {
      pilot.step(w, dt);
      w.update(dt);
      guard++;
    }
  }
}
