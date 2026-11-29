// B-13 三分钟新手局：不是缩小的正式局，只教三件事——拇指怎么按、缺口怎么用、传闻卡不能白拿。
namespace L1 {
  export class TutorialMode {
    duration = 180;
    cap = 49;
    beatIdx = -1;
    prompt = "";
    promptT = 0;
    private fired: { [k: number]: boolean } = {};

    reset(): void {
      this.beatIdx = -1; this.prompt = ""; this.promptT = 0; this.fired = {};
    }

    /** 新手局曲线：N 从 3 爬到 45，TTK 0.5→0.8（配置 tutorial 段） */
    cfg(base: GameConfig): GameConfig {
      const c: any = JSON.parse(JSON.stringify(base));
      const t = base.tutorial;
      c.curves.hp_base = t.hp_base;
      c.curves.hp_growth = t.hp_growth;
      c.curves.n_points = [[0, 3], [t.duration_sec, this.cap]];
      c.curves.ttk_points = [[0, t.ttk_from], [t.duration_sec, t.ttk_to]];
      c.session.main_round_sec = t.duration_sec;
      c.tutorial.onscreen_cap = this.cap;
      return c;
    }

    update(dt: number, t: number, base: GameConfig): void {
      if (this.promptT > 0) this.promptT -= dt;
      const beats = base.tutorial.beats;
      for (let i = 0; i < beats.length; i++) {
        if (t >= beats[i].t && !this.fired[i]) {
          this.fired[i] = true;
          this.beatIdx = i;
          this.prompt = beats[i].beat;
          this.promptT = 4.5;
        }
      }
    }

    /** 按 80 只/分的密度发，全程约 5,800 杀量级（配置 validate 的口径）。
     *  0.80 的折减：同屏口径改成「贴 N(t) 追平」后，原先按边缘入场估的效率不再成立，
     *  实测 1.0 倍会杀到 7,500（+28%），折到 0.73 落回 5,900 一带。 */
    rate(t: number): number {
      const n = this.cap * (t / this.duration);
      const ttk = 0.5 + 0.3 * (t / this.duration);
      return Math.max(n, 3.0) / ttk * 0.73;
    }
  }
}


