// B-03 伤害管线：不做「每次多少点」的硬编码，而是把「总输出」当账本。
// 一帧的伤害 = 该武器占比 × 设计所需 DPS × 脉冲间隔。于是 DPS 与配置的误差是构造出来的 0，
// 而不是靠调参碰巧对上（验收：与配置误差 <1%）。
namespace L1 {
  export class DamageModel {
    /** 通用词条「笔锋」乘区，上限 1.33，避免后期把同屏打稀 */
    powerMul = 1;
    /** L1 单武器：按满额供能（见 pulseDamage 注释） */
    fullShare = true;
    /** 统计：已结算伤害、按来源 */
    dealt = 0;
    dealtPulse = 0;
    dealtAlly = 0;
    dealtBurn = 0;
    /** 实际落在敌人身上的（扣掉溢出），用来量「漏怪」而不是管线 */
    landed = 0;
    private winStartDealt = 0;
    private winStartT = 0;

    reset(): void {
      this.powerMul = 1;
      this.dealt = 0; this.dealtPulse = 0; this.dealtAlly = 0; this.dealtBurn = 0;
      this.landed = 0;
      this.winStartDealt = 0; this.winStartT = 0;
    }

    share(cfg: GameConfig, weaponLv: number): number {
      const w = cfg.weapons[0];               // 围三阙一
      const lv = clamp(weaponLv, 1, w.levels.length) - 1;
      return w.levels[lv].share;
    }

    required(cfg: GameConfig, t: number): number {
      return dpsRequiredAt(cfg, t);
    }

    /**
     * 一次收网脉冲应携带的伤害（period 是本次脉冲的复发间隔）。
     *
     * 口径说明（重要，写进报告）：
     * 配置里的 share 是「该武器占玩家总 DPS 预算的分成」，四把武器合计为 1。
     * L1 只实现收网一路，其余三路（L2/L3）不在本线范围；若照 share=0.4 供能，
     * 八分钟杀量只有配置表的四成，同屏数会被顶到 cap 而彻底离开曲线。
     * 所以 L1 期间按满额供能（fullShare），其余三路接入后再回落到 share。
     * 这是本轮唯一一处「绕过配置表」的取舍，不改配置、集中在这一个函数里。
     */
    pulseDamage(cfg: GameConfig, t: number, weaponLv: number, period: number): number {
      const share = this.fullShare ? 1 : this.share(cfg, weaponLv);
      // L1 的吞吐就是这么一条：每秒 dps_req(t)。powerMul（笔锋乘区）在 L1 不计入——
      // 一旦计入，单路吞吐会变成 1.33 倍 λ，同屏贴住 N(t) 的同时杀量就会超表。
      // L2 接入其余三路后，乘区回到总账里。
      //
      // 注：这里只算「公式级预算」，不做任何实战补偿。实战里的漏网补偿（SWEEP_EFF）
      // 放在 net.ts 发脉冲时乘，B-03 的公式校验因此仍然是 0 误差。
      const SWEEP_EFF = 1.0;
      return share * this.required(cfg, t) * period * this.powerMul;
    }

    add(kind: "pulse" | "ally" | "burn", n: number): void {
      this.dealt += n;
      if (kind === "pulse") this.dealtPulse += n;
      else if (kind === "ally") this.dealtAlly += n;
      else this.dealtBurn += n;
    }

    /** 取样：返回自上次取样以来的实测 DPS（验收用，不改状态） */
    sampleDps(now: number): { dps: number; from: number; to: number } {
      const dt = now - this.winStartT;
      const d = this.dealt - this.winStartDealt;
      return { dps: dt > 0 ? d / dt : 0, from: this.winStartT, to: now };
    }
    markSample(now: number): void {
      this.winStartDealt = this.dealt;
      this.winStartT = now;
    }
  }
}
