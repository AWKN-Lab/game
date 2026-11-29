// B-11 结算出口：只发 RunResult，不写一个字文案。文案归 L2。
namespace L1 {
  export interface RunInput {
    seed: number; duration: number; kills: number; level: number; weaponLv: number;
    cells: Cells; rumorsUsed: number; names: number; cfg: GameConfig;
  }

  export function buildRunResult(i: RunInput): RunResult {
    const zheng = zhengOf(i.cells, i.rumorsUsed, i.cfg);
    return {
      seed: i.seed,
      duration: Math.round(i.duration * 10) / 10,
      kills: i.kills,
      level: i.level,
      weaponLv: i.weaponLv,
      cells: {
        dual: i.cells.dual,
        single_tagged: i.cells.single_tagged,
        rumor: i.cells.rumor,
        blank: i.cells.blank
      },
      rumorsUsed: i.rumorsUsed,
      names: i.names,
      zheng: zheng,
      // 战斗层不判颂／谤／疑；这里只按「证」给一个战斗侧预判，L2 会用倾向 T 覆盖
      tier: tierOf(zheng, i.cfg)
    };
  }
}
