// B-10 记名点：6 个人名 + 6 个卷宗，停留 0.6s 抄录，抄录时移速 −30%。
// 抄录不占用攻击（收网照放），代价只是「你站住了」——这是它和战斗的唯一冲突点。
namespace L1 {
  export const NAMES6 = ["康广仁", "杨深秀", "谭嗣同", "林旭", "杨锐", "刘光第"];
  export const DOCS6 = ["诏书", "奏折", "邸报", "章程", "密札", "账册"];

  export interface NameCtx {
    player: Player;
    cfg: GameConfig;
    rng: Rng;
    t: number;
    cells: Cells;
    fx: Fx;
    /** 抄完一个人名时回调（L1→L2 的 node_copy 就从这里出去） */
    onName?: (id: string) => void;
  }

  export class NameSystem {
    nodes: DocNode[] = [];
    namesDone = 0;
    docsDone = 0;
    timer = 80;
    /** 场上最多同时 2 个，没抄完就不再刷新的，避免「满地文书没人捡」 */
    maxAlive = 2;

    reset(): void {
      this.nodes = [];
      this.namesDone = 0;
      this.docsDone = 0;
      this.timer = 80;
    }

    total(): number { return this.namesDone + this.docsDone; }

    spawn(ctx: NameCtx): void {
      // 在场但没抄完的人名也算「已占名额」：否则 5 名已抄 + 2 张在人手里，
      // 两张一起抄完就变成 7 名，L2 那边按 nodeId 去重会把第 7 条丢成「缺一名」
      let inFlight = 0;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (n.alive && !n.done && n.kind === "name") inFlight++;
      }
      const isName = this.namesDone + inFlight < 6;
      const idx = isName ? this.namesDone + inFlight : this.docsDone;
      let x = 0, y = 0;
      for (let attempt = 0; attempt < 8; attempt++) {
        x = ctx.rng.range(90, W - 90);
        y = ctx.rng.range(340, H - 180);
        if (dist(x, y, ctx.player.x, ctx.player.y) > 150) break;
      }
      this.nodes.push({
        alive: true, x: x, y: y, r: 26, dwell: 0, need: ctx.cfg.boss.copy_dwell_sec,
        done: false, kind: isName ? "name" : "doc",
        label: isName ? NAMES6[idx] : DOCS6[idx], idx: idx
      });
    }

    aliveCount(): number {
      let n = 0;
      for (let i = 0; i < this.nodes.length; i++) if (this.nodes[i].alive && !this.nodes[i].done) n++;
      return n;
    }

    /** @returns 玩家此刻是否在抄录（用于减速） */
    update(dt: number, ctx: NameCtx): boolean {
      if (this.total() < 12 && ctx.t > 60) {
        this.timer -= dt;
        if (this.timer <= 0 && this.aliveCount() < this.maxAlive) {
          this.spawn(ctx);
          this.timer = 30;
        }
      }
      let copying = false;
      const p = ctx.player;
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        if (!nd.alive || nd.done) continue;
        if (dist(nd.x, nd.y, p.x, p.y) < nd.r + p.r) {
          nd.dwell += dt;
          copying = true;
          if (nd.dwell >= nd.need) {
            nd.done = true;
            nd.alive = false;
            if (nd.kind === "name") {
              this.namesDone += 1;
              if (ctx.onName) ctx.onName(nd.label);
            } else this.docsDone += 1;
            // 一格从「未定」变「双源」：空白 −1、双源 +1。开局不预支单源分。
            if (ctx.cells.blank > 0) {
              ctx.cells.dual = Math.min(12, ctx.cells.dual + 1);
              ctx.cells.blank -= 1;
            }
            ctx.fx.add("pickup", nd.x, nd.y, nd.kind === "name" ? 1 : 2);
          }
        } else if (nd.dwell > 0) {
          nd.dwell = Math.max(0, nd.dwell - dt * 0.6);
        }
      }
      return copying;
    }

    /** 回到「记得最全」的唯一条件：6 名全抄 */
    allNames(): boolean { return this.namesDone >= 6; }
  }
}
