/**
 * 史书页模型：一页的全部数据，不含任何绘制细节。
 * HTML 切片、长图、Cocos 渲染层都只吃这一份，页面几何再交给 layout.ts 统一算。
 */
import { CELL_COUNT, CELL_LABEL, type Cell, type CellKind } from './types.ts';
import { computeDimensions, weakest, type Dimension } from './dimensions.ts';
import { judge, TIER_LABEL, type Tier, type ScoreBreakdown } from './score.ts';
import { leanOf, LEAN_LABEL, classifyLean } from './lean.ts';
import { sealFor, type SealMark } from './seal.ts';
import type { NameSource } from './name.ts';

export const CAMPAIGN = {
  era: '承平二十七年',
  campaign: '朔北之役',
  title: '朔北战纪',
} as const;

const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'] as const;

export interface RecordLine {
  no: number;
  numeral: string;
  title: string;
  kind: CellKind;
  sourceLabel: string;
  text: string;
  blank: boolean;
}

export interface PageModel {
  era: string;
  campaign: string;
  title: string;
  lines: RecordLine[];
  dimensions: Dimension[];
  score: ScoreBreakdown;
  tier: Tier;
  tierLabel: string;
  lean: number;
  leanLabel: string;
  seal: SealMark;
  closing: string;
  signature: { name: string; source: NameSource };
  counts: { filled: number; dual: number; rumor: number; blank: number };
}

export function sourceLabelOf(cell: Cell): string {
  if (cell.kind === 'dual') return CELL_LABEL.dual;
  if (cell.kind === 'single') return cell.source === 'archive' ? '单源·档案' : '单源·目击';
  return CELL_LABEL[cell.kind];
}

export function formatScore(value: number): string {
  if (Number.isInteger(value)) return String(value);
  const s = value.toFixed(2);
  return s.replace(/0$/, '');
}

const TIER_OPENER: Record<Tier, string> = {
  doubt: '事有据，辞不溢。',
  doubtSlant: '据已足，辞不溢。',
  praise: '多称其功，少录其过。',
  slander: '多录其过，少称其功。',
  single: '一源独存，事不可断。',
};

const DIM_TAIL: Record<Dimension['key'], string> = {
  evidence: '双源不过数格，后世当知未照。',
  coverage: '十二格有阙，阙处无声。',
  upright: '档案居半，目击未录。',
  balance: '笔有所偏，后世当察其向。',
};

const EMPTY_CLOSING = '十二格皆空。此卷不成史，只成一问。';

/** 一句「未尽之言」：档位定调，最短的那一维开口。 */
export function closingWords(tier: Tier, dims: Dimension[]): string {
  const weak = weakest(dims);
  return `${TIER_OPENER[tier]}${DIM_TAIL[weak.key]}`;
}

export interface BuildPageInput {
  cells: Cell[];
  name: { name: string; source: NameSource };
}

export function buildPage({ cells, name }: BuildPageInput): PageModel {
  if (cells.length !== CELL_COUNT) {
    throw new Error(`史书页需要 ${CELL_COUNT} 格，实为 ${cells.length}`);
  }
  const lean = leanOf(cells);
  const judged = judge(cells, lean);
  const dimensions = computeDimensions(cells);
  const seal = sealFor(judged.tier);

  const lines: RecordLine[] = cells.map((c) => ({
    no: c.no,
    numeral: NUMERALS[c.no - 1] ?? String(c.no),
    title: c.title,
    kind: c.kind,
    sourceLabel: sourceLabelOf(c),
    text: c.text,
    blank: c.kind === 'blank',
  }));

  const counts = {
    filled: cells.filter((c) => c.kind !== 'blank').length,
    dual: cells.filter((c) => c.kind === 'dual').length,
    rumor: cells.filter((c) => c.kind === 'rumor').length,
    blank: cells.filter((c) => c.kind === 'blank').length,
  };

  return {
    era: CAMPAIGN.era,
    campaign: CAMPAIGN.campaign,
    title: CAMPAIGN.title,
    lines,
    dimensions,
    score: {
      sum: judged.sum,
      base: judged.base,
      rumors: judged.rumors,
      penalty: judged.penalty,
      value: judged.value,
      floored: judged.floored,
    },
    tier: judged.tier,
    tierLabel: TIER_LABEL[judged.tier],
    lean,
    leanLabel: LEAN_LABEL[classifyLean(lean)],
    seal,
    closing: counts.filled === 0 ? EMPTY_CLOSING : closingWords(judged.tier, dimensions),
    signature: name,
    counts,
  };
}
