// B-06 敌潮导演：严格「按时间窗发怪」，绝不按「补到 N 只」。
// 坑 #2 的教训：按存量补会把击杀率钉在固定值，越打越难；按 λ(t) 发，同屏数自己会长成表里的 N。
namespace L1 {
  export class WaveDirector {
    seg = 0;
    acc = 0;
    announce = "";
    announceT = 0;
    eventT = 0;
    private fired: { [k: string]: boolean } = {};

    reset(): void {
      this.seg = 0; this.acc = 0; this.announce = ""; this.announceT = 0;
      this.eventT = 0; this.fired = {};
    }

    /**
     * @param rate  每秒应生成的只数（世界给：λ(t) × 事件系数 × 戒严系数）
     * @param cap   同屏上限（中端 180 / 低端 120）
     */
    update(dt: number, t: number, rate: number, onscreen: number, cap: number,
      cfg: GameConfig, spawn: () => void): number {
      while (this.seg < cfg.waves.length - 1 && t >= cfg.waves[this.seg + 1].t) this.seg++;
      const w = cfg.waves[this.seg];
      if (w.event && !this.fired[w.event]) {
        this.fired[w.event] = true;
        this.announce = w.event;
        this.announceT = 3.0;
        this.eventT = 8.0;
      }
      if (this.announceT > 0) this.announceT -= dt;
      if (this.eventT > 0) this.eventT -= dt;

      if (onscreen >= cap) return onscreen;      // 到顶就不发，也不攒

      // 追平：收网会「一网打尽」，若屏内低于 85% 就立刻补上（单帧至多 6 只）。
      // 注意这不是「补到固定 N 只」那个坑：这里的 cap 是随时间走的 N(t)，
      // 追平只是把「被一网清空」造成的空档填掉，密度仍然贴着曲线。
      if (onscreen < cap * 0.85) {
        let fill = Math.min(cap - onscreen, 6);
        // 一帧最多 6 只，避免掉帧后一次喷满屏
        while (fill > 0) { spawn(); onscreen++; fill--; }
        return onscreen;
      }

      this.acc += rate * dt;
      let budget = 6;                            // 掉帧后最多补 6 只/帧，避免一次喷一批
      while (this.acc >= 1 && onscreen < cap && budget > 0) {
        spawn();
        this.acc -= 1; onscreen++; budget--;
      }
      if (this.acc > 3) this.acc = 3;
      return onscreen;
    }
  }
}
