// B-12 对象池 / 合批计数 / 低端降级开关。
// 池的核心不是「省 GC」这件事本身，而是峰值 180 同屏时不要每帧 new：数组长度一旦到峰值就固定。
namespace L1 {
  export class Pool<T extends { alive: boolean }> {
    list: T[] = [];
    private freeIdx: number[] = [];
    constructor(private factory: () => T, prealloc: number) {
      for (let i = 0; i < prealloc; i++) {
        const it = factory();
        it.alive = false;
        (it as any).__i = i;
        this.list.push(it);
        this.freeIdx.push(i);
      }
    }
    acquire(): T | null {
      let idx: number;
      if (this.freeIdx.length) {
        idx = this.freeIdx.pop();
      } else if (this.list.length < 4000) {
        const it = this.factory();
        (it as any).__i = this.list.length;
        this.list.push(it);
        idx = this.list.length - 1;
      } else {
        return null; // 硬顶，防爆
      }
      const it = this.list[idx];
      it.alive = true;
      return it;
    }
    release(inst: T): void {
      if (!inst.alive) return;
      inst.alive = false;
      // 池里每个实例在创建时就绑好槽位号，release 不再做 indexOf，避免峰值时 O(n)
      const i = (inst as any).__i;
      if (typeof i === "number") this.freeIdx.push(i);
    }
    liveCount(): number {
      let n = 0;
      for (let i = 0; i < this.list.length; i++) if (this.list[i].alive) n++;
      return n;
    }
  }

  export class Perf {
    calls = 0;
    callsPeak = 0;
    /** 覆盖层（卡片/结算/debug）最近一帧的批次，单列不与战斗场景混算 */
    uiCalls = 0;
    /** 正在画覆盖层：这一层的批次另算，不进战斗帧峰值 */
    uiLayer = false;
    /** 低端机：同屏 120、关粒子、关屏幕级模糊 */
    low = false;
    frameMs: number[] = [];
    updateMs: number[] = [];
    /** 自上次清零起的帧数与「慢于 45fps 预算（22.2ms）」的帧数 —— 掉帧的口径 */
    nFrames = 0;
    nSlow45 = 0;
    nSlow60 = 0;
    private uStart = 0;
    fps = 60;

    beginFrame(): void { this.calls = 0; this.uStart = nowMs(); }
    call(n: number): void {
      this.calls += n;
      if (!this.uiLayer && this.calls > this.callsPeak) this.callsPeak = this.calls;
    }
    endFrame(dt: number): void {
      const ms = nowMs() - this.uStart;
      // 只统计「正常人一帧」的更新耗时：快进/切后台那种一帧几百毫秒的样本会污染均值
      if (ms < 33.3) {
        this.updateMs.push(ms);
        if (this.updateMs.length > 240) this.updateMs.shift();
      }
      if (dt > 0) {
        const f = 1 / dt;
        this.fps = this.fps * 0.9 + f * 0.1;
        this.frameMs.push(dt * 1000);
        if (this.frameMs.length > 240) this.frameMs.shift();
        this.nFrames++;
        if (dt > 0.0222) this.nSlow45++;
        if (dt > 0.0167 + 0.0015) this.nSlow60++;
      }
    }
    avgUpdateMs(): number {
      if (!this.updateMs.length) return 0;
      let s = 0;
      for (let i = 0; i < this.updateMs.length; i++) s += this.updateMs[i];
      return s / this.updateMs.length;
    }
    p95UpdateMs(): number {
      if (!this.updateMs.length) return 0;
      const a = this.updateMs.slice().sort((x, y) => x - y);
      return a[Math.min(a.length - 1, Math.floor(a.length * 0.95))];
    }
  }

  export let perf: Perf = new Perf();
  export function resetPerf(): void { perf = new Perf(); }

  export function nowMs(): number {
    if (typeof performance !== "undefined" && performance.now) return performance.now();
    const p: any = (globalThis as any).process;
    if (p && p.hrtime && p.hrtime.bigint) return Number(p.hrtime.bigint()) / 1e6;
    return Date.now();
  }
}
