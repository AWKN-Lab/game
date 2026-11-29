// B-05 三灾行为：蝗直线冲、潦推挤减速、燧远程投射。
// 验收只有一句「三类同屏一眼可辨」，所以行为差异必须落在「看的见的动作」上，不能只落在数值上。
namespace L1 {
  export interface BehaviorCtx {
    cfg: GameConfig;
    rng: Rng;
    player: Player;
    t: number;
    list: Enemy[];
    shoot(x: number, y: number, tx: number, ty: number): void;
  }

  /**
   * 蝗：原地蓄力 0.3s（身体缩一下）→ 锁定方向直冲 0.45s → 再蓄力。
   * 直冲段方向锁死，玩家横移即可躲，读得出来是「直线」。
   */
  function stepLocust(e: Enemy, dt: number, ctx: BehaviorCtx): void {
    const L = TUNE.enemy.locust;
    e.t += dt;
    if (e.st === "aim") {
      const p = ctx.player;
      e.aimX = p.x; e.aimY = p.y;
      // 蓄力时轻微向目标靠，避免远距离原地踏步
      const d = dist(e.x, e.y, p.x, p.y);
      if (d > 320) {
        const n = norm(p.x - e.x, p.y - e.y);
        e.x += n.x * L.speed * 0.55 * dt;
        e.y += n.y * L.speed * 0.55 * dt;
      }
      if (e.t >= L.aim) { e.st = "dash"; e.t = 0; }
    } else {
      const n = norm(e.aimX - e.x, e.aimY - e.y);
      e.x += n.x * L.dashSpeed * dt;
      e.y += n.y * L.dashSpeed * dt;
      if (e.t >= L.dash) { e.st = "aim"; e.t = 0; }
    }
  }

  /** 潦：慢推，不可被收网拉动多少，体积推挤其他敌人形成「墙」。 */
  function stepFlood(e: Enemy, dt: number, ctx: BehaviorCtx): void {
    const p = ctx.player;
    const n = norm(p.x - e.x, p.y - e.y);
    e.x += n.x * e.speed * dt;
    e.y += n.y * e.speed * dt;
  }

  /** 潦的推挤体积：把附近的非潦敌人往外挤。放在单独一遍，免得 O(n²) 混在主循环里。 */
  export function pushFloods(list: Enemy[], dt: number): void {
    const push = TUNE.enemy.flood.push;
    for (let i = 0; i < list.length; i++) {
      const f = list[i];
      if (!f.alive || f.kind !== "flood") continue;
      for (let j = 0; j < list.length; j++) {
        const o = list[j];
        if (!o.alive || o === f) continue;
        const dx = o.x - f.x, dy = o.y - f.y;
        const d = len(dx, dy);
        const rr = f.r + o.r + 4;
        if (d > 0.001 && d < rr) {
          const k = (1 - d / rr) * push * dt * (o.kind === "flood" ? 0.25 : 1);
          o.x += dx / d * k;
          o.y += dy / d * k;
        }
      }
    }
  }

  /**
   * 燧：拉开中距（>250 进、<190 退），每 2.4s 抛一枚火点。
   * 高血量、慢、需要绕后——站在它正面会被火片持续烧。
   */
  function stepEmber(e: Enemy, dt: number, ctx: BehaviorCtx): void {
    const E = TUNE.enemy.ember;
    const p = ctx.player;
    const d = dist(e.x, e.y, p.x, p.y);
    const n = norm(p.x - e.x, p.y - e.y);
    if (d > E.keep) { e.x += n.x * e.speed * dt; e.y += n.y * e.speed * dt; }
    else if (d < E.inner) { e.x -= n.x * e.speed * dt; e.y -= n.y * e.speed * dt; }

    e.t += dt;
    if (e.st === "fire") {
      if (e.t >= 0.22) {
        ctx.shoot(e.x, e.y, p.x, p.y);
        e.st = "stand"; e.t = 0;
      }
    } else if (e.t >= E.fireCd) {
      if (d < E.keep + 80) { e.st = "fire"; e.t = 0; }
      else e.t = 0;
    }
  }

  export function stepBehavior(e: Enemy, dt: number, ctx: BehaviorCtx): void {
    if (e.kind === "locust") stepLocust(e, dt, ctx);
    else if (e.kind === "flood") stepFlood(e, dt, ctx);
    else stepEmber(e, dt, ctx);
  }
}
