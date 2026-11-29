// L1 → L2 的唯一出口。L2 的 platform/l1.ts 只认两条事件：
//   node_copy  记名点被抄录一次（同局同节点只算一次）
//   run_end    一局结束，带 bossDown
// 这里把事件排进队列，同时给宿主一条活口：window.__L1EventSink 或 window 上的 'l1:event'。
// 只要事件序列对得上，L2 的 createRunTracker 就能 finish(cells, picks) 出一张史书。
namespace L1 {
  export interface L1Event {
    type: "node_copy" | "run_end";
    runId: string;
    nodeId?: string;
    bossDown?: boolean;
    at: string;
  }

  export type EventSink = (e: L1Event) => void;

  export class Bridge {
    runId: string;
    seed: number;
    queue: L1Event[] = [];
    sink: EventSink | null = null;
    private sentNodes: { [id: string]: boolean } = {};
    private ended = false;

    constructor(seed: number) {
      this.seed = seed;
      this.runId = "l1-" + seed + "-" + bridgeClock();
      const host = typeof window !== "undefined" ? (window as any) : null;
      if (host && typeof host.__L1EventSink === "function") this.sink = host.__L1EventSink as EventSink;
    }

    private emit(e: L1Event): void {
      this.queue.push(e);
      if (this.sink) {
        try { this.sink(e); } catch (err) { /* 宿主出错不能拖垮战斗帧 */ }
      }
      if (typeof window !== "undefined" && typeof CustomEvent !== "undefined") {
        try { (window as any).dispatchEvent(new CustomEvent("l1:event", { detail: e })); } catch (err) { /* 同上 */ }
      }
    }

    /** @returns 是否被采纳（重复抄录同一节点返回 false，和 L2 的去重口径一致） */
    nodeCopy(nodeId: string): boolean {
      if (!nodeId || this.ended || this.sentNodes[nodeId]) return false;
      this.sentNodes[nodeId] = true;
      this.emit({ type: "node_copy", runId: this.runId, nodeId: nodeId, at: nowIso() });
      return true;
    }

    /** @returns 是否记下了这一局的结束（只发一次） */
    runEnd(bossDown: boolean): boolean {
      if (this.ended) return false;
      this.ended = true;
      this.emit({ type: "run_end", runId: this.runId, bossDown: !!bossDown, at: nowIso() });
      return true;
    }

    get done(): boolean { return this.ended; }
    get copies(): number { return Object.keys(this.sentNodes).length; }
  }

  function bridgeClock(): string {
    if (typeof performance !== "undefined" && typeof performance.now === "function") {
      return Math.round(performance.now()).toString(36);
    }
    return Math.round(Date.now() % 1000000).toString(36);
  }

  function nowIso(): string {
    return new Date().toISOString();
  }
}
