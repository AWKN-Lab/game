/**
 * A-03 倾向值：档案独断（谀）与采信传闻（诬）两端的加权差。
 *
 * 权重取法（计划 A-03「档案／传闻权重」）：
 *  - 双源、目击单源 = 无偏，权重 0。直接把亲见之闻录进去，是史官的本分，不该被算成倾向。
 *  - 弃目击、独取档案 = 谀，权重 +1。
 *  - 采信传闻 = 诬，权重 −1。
 * 分母固定为双源事件数 8（不随实填格数变化，否则少填几格就能把倾向压到 0）。
 */
import { EVENT_COUNT, type Cell } from './types.ts';

export const LEAN_THRESHOLD = 0.2;

export const LEAN_WEIGHT = {
  archiveOnly: 1,
  rumor: 1,
} as const;

/** 浮点容差：0.2 恰在阈值上，按「持平」处理 */
const EPS = 1e-9;

export type LeanSide = 'balanced' | 'praise' | 'slander';

/** 谀 − 诬，落在 [−1,1] */
export function leanOf(cells: Cell[]): number {
  const archiveOnly = cells.filter(
    (c) => c.kind === 'single' && c.source === 'archive',
  ).length;
  const rumors = cells.filter((c) => c.kind === 'rumor').length;
  const raw =
    (archiveOnly * LEAN_WEIGHT.archiveOnly - rumors * LEAN_WEIGHT.rumor) /
    EVENT_COUNT;
  const clamped = Math.min(1, Math.max(-1, raw));
  return Math.round(clamped * 1e6) / 1e6;
}

/** |倾向| ≤ 0.2 为持平（含边界 0.2） */
export function isBalanced(lean: number): boolean {
  return Math.abs(lean) <= LEAN_THRESHOLD + EPS;
}

export function classifyLean(lean: number): LeanSide {
  if (isBalanced(lean)) return 'balanced';
  return lean > 0 ? 'praise' : 'slander';
}

/** 倾向的读法，给史书页与调试用 */
export const LEAN_LABEL: Record<LeanSide, string> = {
  balanced: '持平',
  praise: '偏谀',
  slander: '偏诬',
};
