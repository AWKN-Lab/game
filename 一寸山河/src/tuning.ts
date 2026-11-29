// L1 调参表：只放「引擎级」常数。凡是曲线、波次、Boss 血量、武器占比，一律从 Config 派生，
// 这里不重复写一遍数值（避免两处漂移，对应「平衡只改曲线控制点」那条）。
namespace L1 {
  export const TUNE = {
    player: {
      hp: 620,
      r: 17,
      speed: 300,
      iframe: 0.85,
      contact: 1.5,
      regenDelay: 3,
      regenPerSec: 5,
      /** 抄录时移速（1 − 0.3，B-10） */
      copySlow: 0.7
    },
    stick: {
      /** B-01 死区 12px；按下 40px 内必须出摇杆 */
      deadzone: 12,
      ringR: 62,
      knobR: 40,
      tinyZone: 40
    },
    net: {
      /** 1 级收网间隔；攻速倍率把它压到 minPeriod 为止 */
      period: 1.8,
      minPeriod: 0.72,
      /** 漏网补偿：收网只打半径内，圈外正在走近的那一小撮不产生击杀，实测吞吐约 0.83λ。
       *  按固定系数补回预算，让击杀总量落回 λ 积分（±15%）。只乘在发脉冲时，公式校验仍是 0 误差。 */
      sweepEff: 1.12,
      gather: 0.55,
      fade: 0.45,
      r0: 285,
      rMax: 340,
      /** 聚怪牵引半径（r 外溢）与每秒强度：收网是「旋涡」，不是「原地一刀」，
          牵引不够强就变成只打到圈内那十几只，账面预算全打空 */
      pullBand: 360,
      pullRate: 240,
      pullRateLv2: 1.2,
      gapHalf: 58 * Math.PI / 180,
      edgeBand: 0.2,
      edgeSlow: 0.30,
      lv4Delay: 0.18,
      lv6Mul: 3.0,
      maxSlots: 12
    },
    enemy: {
      /** 单体血量倍率：按「出现权重」归一，保证总血量预算贴表 */
      hpMul: { locust: 0.75, flood: 1.35, ember: 1.7 },
      locust: { speed: 200, dashSpeed: 360, aim: 0.30, dash: 0.45, r: 11 },
      flood: { speed: 90, r: 23, push: 42, pullMul: 0.4 },
      ember: { speed: 145, r: 13, keep: 250, inner: 190, fireCd: 2.4, damage: 1 },
      fire: { r: 56, life: 2.4 }
    },
    boss: {
      /** 总窗 45s 由配置；这里只切「有效窗口」的节拍：4 段 × (7.5 可打 + 3.75 转筹) */
      vulnerable: 7.5,
      phaseGap: 3.75,
      r: 44
    },
    spawn: {
      /** 边缘出生点向场内推进的缓冲 */
      margin: 46
    }
  };

  /** 三灾出现时段（GDD 3.2）：蝗 0:00、潦 1:30、燧 3:30 */
  export const UNLOCK = { flood: 90, ember: 210 };
}

