/**
 * A-12 渲染层替换：把同一份 PageModel + layoutSheet 的几何，翻成 Cocos 的
 * Label / Graphics 节点规格。HTML 版与 Cocos 版共用 layout.ts 算坐标，
 * 两边差异只剩字体度量（Cocos Label 的 measure 由引擎给）。
 *
 * 坐标系：layout 用左上原点、y 为基线；Cocos 用左下原点。这里统一翻好，
 * 引擎侧只管 new Node 挂组件，不再做第二次换算。
 */
import type { PageModel } from '../core/page.ts';
import { SHORT_SPEC, layoutSheet, type Measure, type SheetSpec } from '../core/layout.ts';

export type NodeKind = 'Label' | 'Graphics';

export interface CocosNodeSpec {
  name: string;
  kind: NodeKind;
  x: number;
  /** Cocos 左下原点下的 y：Label 为基线，Graphics 为矩形的下边 */
  y: number;
  w: number;
  h: number;
  text?: string;
  fontSize?: number;
  lineHeight?: number;
  color: string;
  /** 0 = 左对齐，1 = 右对齐（Cocos Label 的 horizontalAlign 由锚点 + align 决定） */
  align: 'left' | 'right' | 'center';
  anchorX: number;
  /** Graphics 画描边而非实心块（印章框用） */
  strokeWidth?: number;
  /** 描边时向内收的像素 */
  inset?: number;
}

const INK = '#221f1a';
const INK_SOFT = '#6d6355';
const INK_FAINT = '#9a8f7d';
const SEAL = '#a8322a';

function toCocosY(baselineY: number, height: number): number {
  // 规格里的 y 就是「基线的引擎坐标」，不掺任何字号修正：
  // 基线怎么落到节点框里，由 cocos-mount 按字体 ascent 算，两边只有一处换算。
  return height - baselineY;
}

export function toCocosNodes(
  page: PageModel,
  measure: Measure,
  spec: SheetSpec = SHORT_SPEC,
  opts: { footnote?: boolean } = {},
): CocosNodeSpec[] {
  const layout = layoutSheet(page, measure, spec);
  const H = spec.height;
  const nodes: CocosNodeSpec[] = [];

  nodes.push({
    name: 'era',
    kind: 'Label',
    x: spec.pad,
    y: H - spec.pad,
    w: spec.width - spec.pad * 2,
    h: spec.eraSize * 1.4,
    text: `${page.era} · ${page.campaign}`,
    fontSize: spec.eraSize,
    color: INK_SOFT,
    align: 'left',
    anchorX: 0,
  });

  const titleRun = {
    y: spec.pad + spec.eraSize + spec.titleGap + spec.titleSize,
    fontSize: spec.titleSize,
  };
  nodes.push({
    name: 'title',
    kind: 'Label',
    x: spec.pad,
    y: toCocosY(titleRun.y, H),
    w: spec.width - spec.pad * 2,
    h: spec.titleSize * 1.3,
    text: page.title,
    fontSize: spec.titleSize,
    color: INK,
    align: 'left',
    anchorX: 0,
  });

  nodes.push({
    name: 'rule',
    kind: 'Graphics',
    x: spec.pad,
    y: H - layout.ruleY - 1,
    w: spec.width - spec.pad * 2,
    h: 1,
    color: '#c8bda4',
    align: 'left',
    anchorX: 0,
  });

  for (const row of layout.rows) {
    nodes.push({
      name: `row${row.no}-title`,
      kind: 'Label',
      x: spec.pad,
      y: toCocosY(row.titleRun.y, H),
      w: spec.textWidth,
      h: spec.rowTitleSize * 1.4,
      text: row.titleRun.text,
      fontSize: spec.rowTitleSize,
      color: INK,
      align: 'left',
      anchorX: 0,
    });
    nodes.push({
      name: `row${row.no}-meta`,
      kind: 'Label',
      x: spec.width - spec.pad,
      y: toCocosY(row.metaRun.y, H),
      w: spec.width - spec.pad * 2,
      h: spec.metaSize * 1.4,
      text: row.meta,
      fontSize: spec.metaSize,
      color: row.meta.startsWith('传闻') ? SEAL : INK_SOFT,
      align: 'right',
      anchorX: 1,
    });
    row.textRuns.forEach((run, i) => {
      nodes.push({
        name: `row${row.no}-text${i}`,
        kind: 'Label',
        x: spec.pad,
        y: toCocosY(run.y, H),
        w: spec.textWidth,
        h: spec.textLh,
        text: run.text,
        fontSize: spec.textSize,
        lineHeight: spec.textLh,
        color: row.blank ? INK_FAINT : INK,
        align: 'left',
        anchorX: 0,
      });
    });
  }

  nodes.push({
    name: 'bars-title',
    kind: 'Label',
    x: spec.pad,
    y: toCocosY(layout.barsTitle.y, H),
    w: 120,
    h: spec.barsLabelSize * 1.4,
    text: '四维',
    fontSize: spec.barsLabelSize + 2,
    color: INK_SOFT,
    align: 'left',
    anchorX: 0,
  });

  for (const bar of layout.bars) {
    nodes.push({
      name: `bar-${bar.label}`,
      kind: 'Label',
      x: spec.pad,
      y: toCocosY(bar.y + spec.barsLabelSize, H),
      w: 60,
      h: spec.barsLabelSize * 1.4,
      text: bar.label,
      fontSize: spec.barsLabelSize,
      color: INK_SOFT,
      align: 'left',
      anchorX: 0,
    });
    nodes.push({
      name: `bar-${bar.label}-track`,
      kind: 'Graphics',
      x: spec.pad + 62,
      y: H - bar.y - spec.barH,
      w: bar.trackW,
      h: spec.barH,
      color: '#ddd2ba',
      align: 'left',
      anchorX: 0,
    });
    nodes.push({
      name: `bar-${bar.label}-fill`,
      kind: 'Graphics',
      x: spec.pad + 62,
      y: H - bar.y - spec.barH,
      w: bar.fillW,
      h: spec.barH,
      color: '#3c362c',
      align: 'left',
      anchorX: 0,
    });
    nodes.push({
      name: `bar-${bar.label}-value`,
      kind: 'Label',
      x: spec.width - spec.pad,
      y: toCocosY(bar.y + spec.barsLabelSize, H),
      w: spec.width - spec.pad * 2,
      h: spec.barsLabelSize * 1.4,
      text: bar.valueText,
      fontSize: spec.barsLabelSize,
      color: INK_SOFT,
      align: 'right',
      anchorX: 1,
    });
  }

  nodes.push({
    name: 'score',
    kind: 'Label',
    x: spec.pad,
    y: toCocosY(layout.scoreValue.y, H),
    w: Math.ceil(measure(layout.scoreValue.text, spec.scoreValueSize)) + 12,
    h: spec.scoreValueSize,
    text: layout.scoreValue.text,
    fontSize: spec.scoreValueSize,
    color: INK,
    align: 'left',
    anchorX: 0,
  });

  nodes.push({
    name: 'tier',
    kind: 'Label',
    x: layout.tierRun.x,
    y: toCocosY(layout.tierRun.y, H),
    w: 120,
    h: spec.scoreTierSize * 1.4,
    text: layout.tierRun.text,
    fontSize: spec.scoreTierSize,
    color: INK_SOFT,
    align: 'left',
    anchorX: 0,
  });

  nodes.push({
    name: 'score-note',
    kind: 'Label',
    x: layout.scoreNote.x,
    y: toCocosY(layout.scoreNote.y, H),
    w: 220,
    h: spec.metaSize * 1.4,
    text: layout.scoreNote.text,
    fontSize: spec.metaSize,
    color: INK_FAINT,
    align: 'left',
    anchorX: 0,
  });

  nodes.push({
    name: 'seal-frame',
    kind: 'Graphics',
    x: layout.seal.x,
    y: H - layout.seal.y - layout.seal.h,
    w: layout.seal.w,
    h: layout.seal.h,
    color: SEAL,
    align: 'left',
    anchorX: 0,
    strokeWidth: 3,
    inset: 1.5,
  });
  nodes.push({
    name: 'seal-frame-inner',
    kind: 'Graphics',
    x: layout.seal.x,
    y: H - layout.seal.y - layout.seal.h,
    w: layout.seal.w,
    h: layout.seal.h,
    color: SEAL,
    align: 'left',
    anchorX: 0,
    strokeWidth: 1,
    inset: 6,
  });

  // 印文按单字竖排落成两个 Label，和 Canvas 版的画法对齐
  {
    const chars = Array.from(layout.seal.text);
    const cell = (layout.seal.h - 32) / chars.length;
    const fs = Math.min(layout.seal.w - 26, cell - 8);
    chars.forEach((ch, i) => {
      const centerY = layout.seal.y + 16 + cell * (i + 0.5);
      nodes.push({
        name: `seal-char${i}`,
        kind: 'Label',
        x: layout.seal.x + layout.seal.w / 2,
        y: toCocosY(centerY + fs * 0.36, H),
        w: layout.seal.w,
        h: cell,
        text: ch,
        fontSize: fs,
        color: SEAL,
        align: 'center',
        anchorX: 0.5,
      });
    });
  }

  nodes.push({
    name: 'closing-label',
    kind: 'Label',
    x: spec.pad,
    y: toCocosY(layout.closingLabel.y, H),
    w: 140,
    h: spec.closingSize * 1.4,
    text: '未尽之言',
    fontSize: spec.closingSize,
    color: INK_SOFT,
    align: 'left',
    anchorX: 0,
  });

  layout.closingLines.forEach((line, i) => {
    nodes.push({
      name: `closing-${i}`,
      kind: 'Label',
      x: line.x,
      y: toCocosY(line.y, H),
      w: spec.textWidth,
      h: spec.closingLh,
      text: line.text,
      fontSize: spec.closingSize,
      lineHeight: spec.closingLh,
      color: INK,
      align: 'left',
      anchorX: 0,
    });
  });

  nodes.push({
    name: 'signature',
    kind: 'Label',
    x: spec.pad,
    y: toCocosY(layout.signature.nameRun.y, H),
    w: spec.width - spec.pad * 2,
    h: spec.signSize * 1.4,
    text: layout.signature.nameRun.text,
    fontSize: spec.signSize,
    color: INK,
    align: 'left',
    anchorX: 0,
  });

  nodes.push({
    name: 'date',
    kind: 'Label',
    x: layout.signature.dateRun.x,
    y: toCocosY(layout.signature.dateRun.y, H),
    w: 220,
    h: spec.metaSize * 1.4,
    text: layout.signature.dateRun.text,
    fontSize: spec.metaSize,
    color: INK_SOFT,
    align: 'right',
    anchorX: 1,
  });

  // 两条横线：行尾一条、落款之上一条
  const rowsBottom = layout.rows.length
    ? layout.rows[layout.rows.length - 1].y + layout.rows[layout.rows.length - 1].h + 6
    : layout.ruleY + 20;
  nodes.push({
    name: 'rule-rows',
    kind: 'Graphics',
    x: spec.pad,
    y: H - rowsBottom - 1,
    w: spec.width - spec.pad * 2,
    h: 1,
    color: '#c8bda4',
    align: 'left',
    anchorX: 0,
  });
  nodes.push({
    name: 'rule-sign',
    kind: 'Graphics',
    x: spec.pad,
    y: H - (layout.signature.y - 12) - 1,
    w: spec.width - spec.pad * 2,
    h: 1,
    color: '#c8bda4',
    align: 'left',
    anchorX: 0,
  });

  if (opts.footnote !== false) {
    nodes.push({
      name: 'footnote',
      kind: 'Label',
      x: spec.width - spec.pad,
      y: toCocosY(layout.signature.y - 30, H),
      w: spec.width - spec.pad * 2,
      h: spec.metaSize * 1.4,
      text: `证 = (Σ格分 / 24) × 100 － 5 × 传闻 ${page.counts.rumor}　·　格分 ${page.score.sum} / 24`,
      fontSize: spec.metaSize - 1,
      color: INK_FAINT,
      align: 'right',
      anchorX: 1,
    });
  }

  return nodes;
}

/** 与 HTML 版对齐的自检：节点框都在页内，12 行齐全 */
export function auditNodes(nodes: CocosNodeSpec[], width: number, height: number): string[] {
  const problems: string[] = [];
  for (const n of nodes) {
    // Label 的 x 是锚点位置：左对齐在图左，右对齐在图右，居中在图心
    const left = n.anchorX === 1 ? n.x - n.w : n.anchorX === 0.5 ? n.x - n.w / 2 : n.x;
    if (left < -0.5 || left + n.w > width + 0.5) problems.push(`${n.name} 越出左右边界`);
    if (n.y < -0.5 || n.y > height + 0.5) problems.push(`${n.name} 越出上下边界`);
  }
  const rows = new Set(nodes.filter((n) => /^row(\d+)-title$/.test(n.name)).map((n) => n.name));
  if (rows.size !== 12) problems.push(`记事行应为 12，实为 ${rows.size}`);
  return problems;
}

