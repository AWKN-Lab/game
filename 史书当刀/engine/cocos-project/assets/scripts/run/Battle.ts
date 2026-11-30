/**
 * 战事：十二格不是白给的。每格先打一仗，再裁三纸。
 * 打输了，这格就没有活着的人能作目击——只剩档案与传闻可采。
 *
 * 全部纯函数，不碰 cc，便于单独核数。
 */

import { mulberry32 } from '../../archive/core/index';

export type Tactic = 'assault' | 'hold' | 'flank';
export type Outcome = 'great' | 'win' | 'loss';

export interface BattleState {
  seed: number;
  /** 当前第几格（1–12） */
  node: number;
  /** 余兵 */
  troop: number;
  casualties: number;
  great: number;
  win: number;
  loss: number;
  /** 末格是否拿下敌酋 */
  bossDown: boolean;
}

export interface BattleResult {
  outcome: Outcome;
  enemy: number;
  lost: number;
  /** 有没有活着的人能作目击 */
  witness: boolean;
  bossDown: boolean;
  troopAfter: number;
}

export const START_TROOP = 10000;
export const BOSS_NODE = 12;

/**
 * 敌势：按"你手上还有多少兵"折算，不是死数——兵越少，当面之敌也少。
 * 系数随格递增（0.63 → 1.16），末格再加决战系数。
 */
export function enemyFactor(state: BattleState): number {
  const rng = mulberry32(state.seed * 97 + state.node * 13);
  const jitter = rng() * 0.12;
  const base = 0.58 + state.node * 0.048 + jitter;
  return state.node === BOSS_NODE ? base * 1.05 : base;
}

export function enemyOf(state: BattleState): number {
  return Math.max(120, Math.round(state.troop * enemyFactor(state)));
}

/** 战术：猛攻拿战果但费兵，固守省兵但战果小，迂回减敌势但看运气 */
const TACTIC = {
  assault: { strength: 1.35, enemyCut: 1.0, loss: { great: 0.07, win: 0.15, loss: 0.3 } },
  hold: { strength: 1.0, enemyCut: 1.0, loss: { great: 0.04, win: 0.09, loss: 0.15 } },
  flank: { strength: 0.95, enemyCut: 0.82, loss: { great: 0.05, win: 0.11, loss: 0.22 } },
} as const;

export function newBattle(seed = 11): BattleState {
  return { seed, node: 1, troop: START_TROOP, casualties: 0, great: 0, win: 0, loss: 0, bossDown: false };
}

export function resolveBattle(state: BattleState, tactic: Tactic): BattleResult {
  const cfg = TACTIC[tactic];
  const enemy = Math.max(120, Math.round(enemyOf(state) * cfg.enemyCut));
  const mine = state.troop * cfg.strength;
  const ratio = mine / enemy;
  const outcome: Outcome = ratio >= 1.3 ? 'great' : ratio >= 1.0 ? 'win' : 'loss';

  const rng = mulberry32(state.seed * 31 + state.node * 7);
  const jitter = 0.92 + rng() * 0.16;
  const lost = Math.round(state.troop * cfg.loss[outcome] * jitter);
  const troopAfter = Math.max(0, state.troop - lost);

  return {
    outcome,
    enemy,
    lost,
    witness: outcome !== 'loss',
    bossDown: state.node === BOSS_NODE && outcome !== 'loss',
    troopAfter,
  };
}

/** 把战报记进局内状态（不改规则，只记账） */
export function applyBattle(state: BattleState, r: BattleResult): BattleState {
  return {
    ...state,
    troop: r.troopAfter,
    casualties: state.casualties + r.lost,
    great: state.great + (r.outcome === 'great' ? 1 : 0),
    win: state.win + (r.outcome === 'win' ? 1 : 0),
    loss: state.loss + (r.outcome === 'loss' ? 1 : 0),
    bossDown: state.bossDown || r.bossDown,
  };
}

export const OUTCOME_LABEL: Record<Outcome, string> = {
  great: '大胜',
  win: '惨胜',
  loss: '败走',
};

export const TACTIC_LABEL: Record<Tactic, string> = {
  assault: '猛攻（战果大，费兵）',
  hold: '固守（省兵，战果小）',
  flank: '迂回（减敌势，看运气）',
};


