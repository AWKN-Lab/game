/**
 * 四维：把「这局是怎么记的」摊成四根条，四根都是「越高越好」，各指一种史德：
 *  - 徵实：已填格中双源所占比例（两源相证）
 *  - 备录：12 格填了几格（勤）
 *  - 直笔：已填格中档案侧站住的比例（不弃官档）
 *  - 持平：100 − |倾向|×100（不偏）
 * 弱的一维就是这一页的短处，未尽之言从那里开口。
 * 不能拿证分换算凑数——那样四根条只是同一句话说了四遍。
 */
import { CELL_COUNT, type Cell } from './types.ts';
import { leanOf } from './lean.ts';

export type DimensionKey = 'evidence' | 'coverage' | 'upright' | 'balance';

export interface Dimension {
  key: DimensionKey;
  label: string;
  value: number;
  hint: string;
}

const HINT: Record<DimensionKey, string> = {
  evidence: '两源相证者',
  coverage: '十二格已录',
  upright: '档案站住者',
  balance: '笔无所偏',
};

export const DIMENSION_LABELS: Record<DimensionKey, string> = {
  evidence: '徵实',
  coverage: '备录',
  upright: '直笔',
  balance: '持平',
};

function pct(part: number, whole: number): number {
  if (whole <= 0) return 0;
  return Math.round((part / whole) * 1000) / 10;
}

export function computeDimensions(cells: Cell[]): Dimension[] {
  const filled = cells.filter((c) => c.kind !== 'blank').length;
  const dual = cells.filter((c) => c.kind === 'dual').length;
  const archiveSide = cells.filter(
    (c) => c.kind === 'dual' || (c.kind === 'single' && c.source === 'archive'),
  ).length;
  const balanced = filled === 0 ? 0 : 100 - Math.abs(leanOf(cells)) * 100;

  return [
    { key: 'evidence', label: DIMENSION_LABELS.evidence, value: pct(dual, filled), hint: HINT.evidence },
    { key: 'coverage', label: DIMENSION_LABELS.coverage, value: pct(filled, CELL_COUNT), hint: HINT.coverage },
    { key: 'upright', label: DIMENSION_LABELS.upright, value: pct(archiveSide, filled), hint: HINT.upright },
    {
      key: 'balance',
      label: DIMENSION_LABELS.balance,
      value: Math.round(balanced * 10) / 10,
      hint: HINT.balance,
    },
  ];
}

/** 最弱的一维：未尽之言从这里开口 */
export function weakest(dims: Dimension[]): Dimension {
  return dims.reduce((acc, d) => (d.value < acc.value ? d : acc), dims[0] as Dimension);
}
