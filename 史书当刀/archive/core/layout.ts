/**
 * 版面几何的唯一出处。HTML、长图 canvas、Cocos 渲染层都调这里，
 * 换渲染层时只换「怎么画」，不重算「画在哪」。
 *
 * 换行按宽度量（measure 注入），不是按字数切——计划 §7 第 4 条踩过的坑。
 * 同时做禁则：句读不许落到行首，开引号不许留在行末。
 */
import type { PageModel } from './page.ts';

export type Measure = (text: string, fontSize: number) => number;

/** 不许出现在行首的字符 */
const NO_START = new Set(
  Array.from('，。、；：？！）」』】〉》·,.;:?!)]}%‰'),
);
/** 不许留在行末的字符 */
const NO_END = new Set(Array.from('（「『【〈《([{“‘'));

export function wrapByWidth(
  measure: Measure,
  text: string,
  fontSize: number,
  maxWidth: number,
): string[] {
  const chars = Array.from(text);
  const lines: string[] = [];
  let line = '';
  let i = 0;

  while (i < chars.length) {
    const ch = chars[i] as string;
    const next = line + ch;
    if (measure(next, fontSize) <= maxWidth || line === '') {
      line = next;
      i += 1;
      continue;
    }
    // 放不下：句读随前一字挂在行末（悬挂缩进），开引号则不留在行末
    const follow = chars[i] as string;
    if (NO_START.has(follow)) {
      line += follow;
      i += 1;
      lines.push(line);
      line = '';
      continue;
    }
    let carry = '';
    const last = Array.from(line).pop();
    if (last !== undefined && NO_END.has(last)) {
      carry = last;
      line = Array.from(line).slice(0, -1).join('');
    }
    lines.push(line);
    line = carry;
  }
  if (line !== '') lines.push(line);
  return lines.length > 0 ? lines : [''];
}

export interface SheetSpec {
  width: number;
  height: number;
  pad: number;
  eraSize: number;
  titleSize: number;
  titleGap: number;
  ruleGap: number;
  rowTitleSize: number;
  metaSize: number;
  textSize: number;
  textLh: number;
  textWidth: number;
  minRowH: number;
  maxTextLines: number;
  barsLabelSize: number;
  barTrackW: number;
  barH: number;
  barRowH: number;
  scoreValueSize: number;
  scoreTierSize: number;
  sealSize: number;
  closingSize: number;
  closingLh: number;
  signSize: number;
  sectionGap: number;
}

export const LONG_SPEC: SheetSpec = {
  width: 750,
  height: 2000,
  pad: 56,
  eraSize: 18,
  titleSize: 48,
  titleGap: 14,
  ruleGap: 28,
  rowTitleSize: 21,
  metaSize: 15,
  textSize: 17,
  textLh: 27,
  textWidth: 614,
  minRowH: 78,
  maxTextLines: 3,
  barsLabelSize: 16,
  barTrackW: 452,
  barH: 10,
  barRowH: 38,
  scoreValueSize: 58,
  scoreTierSize: 22,
  sealSize: 108,
  closingSize: 19,
  closingLh: 31,
  signSize: 20,
  sectionGap: 30,
};

export const SHORT_SPEC: SheetSpec = {
  width: 750,
  height: 1334,
  pad: 34,
  eraSize: 14,
  titleSize: 36,
  titleGap: 10,
  ruleGap: 20,
  rowTitleSize: 17,
  metaSize: 12,
  textSize: 15,
  textLh: 20,
  textWidth: 560,
  minRowH: 54,
  maxTextLines: 1,
  barsLabelSize: 14,
  barTrackW: 380,
  barH: 7,
  barRowH: 24,
  scoreValueSize: 42,
  scoreTierSize: 17,
  sealSize: 72,
  closingSize: 14,
  closingLh: 20,
  signSize: 15,
  sectionGap: 12,
};

export interface TextRun {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  align: 'left' | 'right' | 'center';
}

export interface RowLayout {
  no: number;
  y: number;
  h: number;
  numeral: string;
  title: string;
  meta: string;
  lines: string[];
  blank: boolean;
  titleRun: TextRun;
  metaRun: TextRun;
  textRuns: TextRun[];
}

export interface BarLayout {
  label: string;
  valueText: string;
  trackW: number;
  fillW: number;
  y: number;
  labelRun: TextRun;
  valueRun: TextRun;
}

export interface SheetLayout {
  spec: SheetSpec;
  rows: RowLayout[];
  bars: BarLayout[];
  barsTitle: TextRun;
  scoreValue: TextRun;
  tierRun: TextRun;
  scoreNote: TextRun;
  seal: { x: number; y: number; w: number; h: number; text: string; slantMark: boolean };
  closingLabel: TextRun;
  closingLines: TextRun[];
  signature: { y: number; nameRun: TextRun; dateRun: TextRun };
  ruleY: number;
  /** 内容最低点，用于「不溢出」验收 */
  contentBottom: number;
  /** 行距被压到最小值以下 = 这一页塞不下 */
  overflow: boolean;
}

function alignRight(run: Omit<TextRun, 'align'>): TextRun {
  return { ...run, align: 'right' };
}

export function layoutSheet(page: PageModel, measure: Measure, spec: SheetSpec = LONG_SPEC): SheetLayout {
  const { width, height, pad } = spec;
  const leftX = pad;
  const rightX = width - pad;

  const eraRun: TextRun = {
    text: `${page.era} · ${page.campaign}`,
    x: leftX,
    y: pad + spec.eraSize,
    fontSize: spec.eraSize,
    align: 'left',
  };
  const titleRun: TextRun = {
    text: page.title,
    x: leftX,
    y: eraRun.y + spec.titleGap + spec.titleSize,
    fontSize: spec.titleSize,
    align: 'left',
  };
  const ruleY = titleRun.y + spec.ruleGap;

  // 落款贴底，其余块从 ruleY 往下排
  const signY = height - pad - spec.signSize;
  const signH = spec.signSize;

  const rows: RowLayout[] = [];
  let rowTextBottom = ruleY + 18;

  for (const line of page.lines) {
    const text = line.blank ? '—— 未录 ——' : line.text;
    const lines = wrapByWidth(measure, text, spec.textSize, spec.textWidth).slice(0, spec.maxTextLines);
    const h = Math.max(spec.minRowH, spec.rowTitleSize + 6 + lines.length * spec.textLh + 12);
    rows.push({
      no: line.no,
      y: 0,
      h,
      numeral: line.numeral,
      title: line.title,
      meta: line.sourceLabel,
      lines,
      blank: line.blank,
      titleRun: {
        text: `${line.numeral}　${line.title}`,
        x: leftX,
        y: 0,
        fontSize: spec.rowTitleSize,
        align: 'left',
      },
      metaRun: alignRight({
        text: line.sourceLabel,
        x: rightX,
        y: 0,
        fontSize: spec.metaSize,
      }),
      textRuns: lines.map((t) => ({
        text: t,
        x: leftX,
        y: 0,
        fontSize: spec.textSize,
        align: 'left' as const,
      })),
    });
  }

  const rowsTotal = rows.reduce((a, r) => a + r.h, 0);
  const barsTitleH = spec.barsLabelSize + 22;
  const barsH = barsTitleH + spec.barsLabelSize + 6 + 4 * spec.barRowH;
  const scoreH = Math.max(spec.scoreValueSize, spec.sealSize) + 24;
  const closingH = spec.closingLh + 2 * spec.closingLh;
  const fixed = barsH + scoreH + closingH + spec.sectionGap * 3;
  const blockTop = ruleY + 18;
  const blockBottom = signY - spec.sectionGap * 2;
  const available = blockBottom - blockTop - fixed - rowsTotal;
  const gaps = rows.length > 1 ? rows.length - 1 : 1;
  const gap = Math.max(6, Math.min(34, Math.floor(available / gaps)));

  let y = blockTop;
  for (const row of rows) {
    row.y = y;
    row.titleRun.y = y + spec.rowTitleSize;
    row.metaRun.y = y + spec.metaSize;
    row.textRuns.forEach((run, idx) => {
      run.y = y + spec.rowTitleSize + 6 + spec.textLh * (idx + 1) - (spec.textLh - spec.textSize);
    });
    y += row.h + gap;
  }
  rowTextBottom = y - gap;

  const barsTitle: TextRun = {
    text: '四维',
    x: leftX,
    y: rowTextBottom + spec.sectionGap + spec.barsLabelSize,
    fontSize: spec.barsLabelSize + 2,
    align: 'left',
  };

  const bars: BarLayout[] = page.dimensions.map((d, i) => {
    const trackY = barsTitle.y + 22 + i * spec.barRowH;
    return {
      label: d.label,
      valueText: `${d.value.toFixed(1)}`,
      trackW: spec.barTrackW,
      fillW: Math.round((spec.barTrackW * d.value) / 100),
      y: trackY,
      labelRun: { text: d.label, x: leftX, y: trackY + 4, fontSize: spec.barsLabelSize, align: 'left' },
      valueRun: alignRight({
        text: `${d.value.toFixed(1)}`,
        x: rightX,
        y: trackY + 4,
        fontSize: spec.barsLabelSize,
      }),
    };
  });

  const barsBottom = barsTitle.y + 22 + 4 * spec.barRowH;
  const scoreTop = barsBottom + spec.sectionGap;
  const scoreValueBaseline = scoreTop + spec.scoreValueSize;
  const scoreText = page.score.value.toFixed(2).replace(/\.?0+$/, '');
  const scoreValue: TextRun = {
    text: scoreText,
    x: leftX,
    y: scoreValueBaseline,
    fontSize: spec.scoreValueSize,
    align: 'left',
  };
  // 档位与注脚跟在证分后面，位置按实测字宽推，不写死倍数——否则「63.75」会把「颂」压住
  const scoreWidth = measure(scoreText, spec.scoreValueSize);
  const sideX = leftX + scoreWidth + 18;
  const tierRun: TextRun = {
    text: page.tierLabel,
    x: sideX,
    y: scoreValueBaseline - 6,
    fontSize: spec.scoreTierSize,
    align: 'left',
  };
  const scoreNote: TextRun = {
    text: `传闻 ${page.counts.rumor} 条　底分 ${page.score.base.toFixed(2).replace(/\.?0+$/, '')}`,
    x: sideX,
    y: scoreValueBaseline + 22,
    fontSize: spec.metaSize,
    align: 'left',
  };
  const seal = {
    x: rightX - spec.sealSize,
    y: scoreTop + 4,
    w: spec.sealSize,
    h: spec.sealSize,
    text: page.seal.seal.text,
    slantMark: page.seal.slantMark,
  };

  const closingTop = scoreTop + scoreH + spec.sectionGap;
  const closingLabel: TextRun = {
    text: '未尽之言',
    x: leftX,
    y: closingTop + spec.closingSize,
    fontSize: spec.closingSize,
    align: 'left',
  };
  const closingText = wrapByWidth(measure, page.closing, spec.closingSize, spec.textWidth);
  const closingLines: TextRun[] = closingText.map((t, idx) => ({
    text: t,
    x: leftX,
    y: closingLabel.y + spec.closingLh * (idx + 1),
    fontSize: spec.closingSize,
    align: 'left',
  }));

  const nameRun: TextRun = {
    text: `史官　${page.signature.name}　谨录`,
    x: leftX,
    y: signY + spec.signSize,
    fontSize: spec.signSize,
    align: 'left',
  };
  const dateRun: TextRun = {
    text: `${page.era}十一月`,
    x: rightX,
    y: signY + spec.signSize,
    fontSize: spec.metaSize,
    align: 'right',
  };

  // 未尽之言与落款之间的余白：把一半余量分给未尽之言，让它离落款近些，
  // 免得整页的空白全堆在页脚，像排坏的公文。
  const closingBottomRaw =
    closingLines.length > 0
      ? (closingLines[closingLines.length - 1] as TextRun).y + 6
      : closingLabel.y;
  const slack = signY - 30 - closingBottomRaw;
  const shift = Math.max(0, Math.min(84, Math.round(slack / 2)));
  closingLabel.y += shift;
  for (const line of closingLines) line.y += shift;

  const closingBottom =
    closingLines.length > 0
      ? (closingLines[closingLines.length - 1] as TextRun).y + 6
      : closingLabel.y;

  return {
    spec,
    rows,
    bars,
    barsTitle,
    scoreValue,
    tierRun,
    scoreNote,
    seal,
    closingLabel,
    closingLines,
    signature: { y: signY, nameRun, dateRun },
    ruleY,
    contentBottom: signY + signH,
    overflow: closingBottom > signY - 4 || gap < 3,
  };
}
