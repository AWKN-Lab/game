/**
 * A-02 证分公式与档位判定。
 *
 * 证 = (Σ 格分 / 24) × 100 − 5 × 采信传闻数
 * 24 为 12 格全双源的理论满值。
 *
 * 传闻护底（计划 §7「传闻扣分过重」的修法）：
 * 底分 ≥ 80 时，扣分后不得跌破 80。扣分只在「疑」这一档内部起作用
 * （把 100 拉回 80 出头），不会把玩家一脚踹进「颂」或「单源」。
 * 底分 < 80 时按公式实扣，算例 63.75 即由此得出。
 */
import { CELL_WEIGHT, type Cell } from './types.ts';
import { isBalanced } from './lean.ts';

export const MAX_SUM = 24;
export const RUMOR_PENALTY = 5;
export const DOUBT_MIN = 80;
export const SINGLE_MAX = 60;

export type Tier = 'doubt' | 'doubtSlant' | 'praise' | 'slander' | 'single';

export const TIER_LABEL: Record<Tier, string> = {
  doubt: '疑',
  doubtSlant: '疑·偏',
  praise: '颂',
  slander: '谤',
  single: '单源',
};

export interface ScoreBreakdown {
  /** 格分之和 */
  sum: number;
  /** 未扣传闻的底分 */
  base: number;
  /** 采信传闻格数 */
  rumors: number;
  /** 应扣分数 */
  penalty: number;
  /** 最终证分 */
  value: number;
  /** 是否被护底托到 80 */
  floored: boolean;
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function sumWeights(cells: Cell[]): number {
  return cells.reduce((acc, c) => acc + CELL_WEIGHT[c.kind], 0);
}

export function countRumors(cells: Cell[]): number {
  return cells.filter((c) => c.kind === 'rumor').length;
}

export function computeScore(cells: Cell[]): ScoreBreakdown {
  const sum = sumWeights(cells);
  const baseRaw = (sum / MAX_SUM) * 100;
  const base = round2(baseRaw);
  const rumors = countRumors(cells);
  const penalty = rumors * RUMOR_PENALTY;
  const deducted = baseRaw - penalty;

  let value: number;
  let floored = false;
  if (baseRaw >= DOUBT_MIN) {
    if (deducted < DOUBT_MIN) {
      value = DOUBT_MIN;
      floored = rumors > 0;
    } else {
      value = deducted;
    }
  } else {
    value = Math.max(deducted, 0);
  }

  return {
    sum,
    base,
    rumors,
    penalty,
    value: round2(value),
    floored,
  };
}

/**
 * 五档判定（计划 §1.3 的三档 + 疑的两分）：
 *  - 证 ≥ 80，|倾向| ≤ 0.2 → 疑
 *  - 证 ≥ 80，有偏        → 疑·偏
 *  - 60–79               → 颂（偏谀）/ 谤（偏诬）
 *  - < 60                → 单源
 * 边界：80 归入疑一档，79.99 归入颂谤；60 归入颂谤，59.99 归入单源。
 * 60–79 且倾向恰为 0 时判「颂」——一局下来什么都还没定，只能算作称述。
 */
export function decideTier(value: number, lean: number): Tier {
  if (value < SINGLE_MAX) return 'single';
  if (value >= DOUBT_MIN) return isBalanced(lean) ? 'doubt' : 'doubtSlant';
  if (lean > 0) return 'praise';
  if (lean < 0) return 'slander';
  return 'praise';
}

export interface Judgement extends ScoreBreakdown {
  lean: number;
  tier: Tier;
  tierLabel: string;
}

export function judge(cells: Cell[], lean: number): Judgement {
  const score = computeScore(cells);
  const tier = decideTier(score.value, lean);
  return { ...score, lean, tier, tierLabel: TIER_LABEL[tier] };
}
