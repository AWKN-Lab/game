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
    docTimer = 60;
    /** 场上最多同时 2 个，没抄完就不再刷新的，避免「满地文书没人捡」 */
    maxAlive = 2;

    reset(): void {
      this.nodes = [];
      this.namesDone = 0;
      this.docsDone = 0;
      this.timer = 80;
      this.docTimer = 60;
    }

    /** 场上未抄完的卷宗数（副通道的占位判断） */
    docInFlight(): number {
      let n = 0;
      for (let i = 0; i < this.nodes.length; i++) {
        const nd = this.nodes[i];
        if (nd.alive && !nd.done && nd.kind === "doc") n++;
      }
      return n;
    }

    total(): number { return this.namesDone + this.docsDone; }

    spawn(ctx: NameCtx, forceDoc = false): void {
      // 在场但没抄完的也算「已占名额」：否则 5 名已抄 + 2 张在人手里，
      // 两张一起抄完就变成 7 名，L2 那边按 nodeId 去重会把第 7 条丢成「缺一名」
      let inFlight = 0, docInFlight = 0;
      for (let i = 0; i < this.nodes.length; i++) {
        const n = this.nodes[i];
        if (!n.alive || n.done) continue;
        if (n.kind === "name") inFlight++; else docInFlight++;
      }
      const nameLeft = 6 - (this.namesDone + inFlight);
      const docLeft = 6 - (this.docsDone + docInFlight);
      // 人名走主通道（6 名抄完才算「记得最全」）；卷宗走副通道，别跟人名抢队头
      const isName = !forceDoc && nameLeft > 0;
      const idx = isName ? this.namesDone + inFlight : this.docsDone + docInFlight;
      if (!isName && docLeft <= 0) return;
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
      const first = ctx.cfg.names ? ctx.cfg.names.first_sec : 60;
      const gap = ctx.cfg.names ? ctx.cfg.names.gap_sec : 30;
      const docFirst = ctx.cfg.names ? ctx.cfg.names.doc_first_sec : 90;
      const docGap = ctx.cfg.names ? ctx.cfg.names.doc_gap_sec : 45;
      if (ctx.cfg.names) this.maxAlive = ctx.cfg.names.max_alive;
      if (this.total() < 12 && ctx.t > first) {
        this.timer -= dt;
        if (this.timer <= 0 && this.aliveCount() < this.maxAlive) {
          this.spawn(ctx);
          this.timer = gap;
        }
      }
      // 卷宗副通道：自己的节奏，不受人名队头阻塞——12 格里 6 格靠它
      if (this.docsDone + this.docInFlight() < 6 && ctx.t > docFirst) {
        this.docTimer -= dt;
        if (this.docTimer <= 0 && this.aliveCount() < this.maxAlive + 1) {
          this.spawn(ctx, true);
          this.docTimer = docGap;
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
            // 记账：人名 = 双源（档案 + 目击都对上了），卷宗 = 单源·档案（只有档案这一头）
            // 这是配置 scoring.worked_example 的口径：6 双源 + 4 单源 + 1 传闻 + 1 阙如 = 63.75
            if (ctx.cells.blank > 0) {
              if (nd.kind === "name") {
                ctx.cells.dual = Math.min(12, ctx.cells.dual + 1);
              } else {
                ctx.cells.single_tagged = Math.min(12, ctx.cells.single_tagged + 1);
              }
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
