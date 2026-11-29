/**
 * 史书页绘制层（引擎无关）：只读 layout.ts 算好的坐标，不自己算版式。
 * 浏览器切片与抖音小游戏共用这一份；Cocos 版按同一份坐标画（见 cocos-adapter.ts）。
 *
 * 这里不碰 document：字体就绪的判断交给调用方（浏览器用 readyFonts，小游戏用 tt.loadFont
 * 拿到 family 再传进来），量宽只依赖 ctx.measureText。
 */
import { LONG_SPEC, SHORT_SPEC, layoutSheet } from '../core/layout.ts';
import { FONT, THEME } from './theme.ts';
import type { PageModel } from '../core/page.ts';

export { FONT, THEME, LONG_SPEC, SHORT_SPEC };

/** 浏览器专用：等子集字体就绪再画，字体没到位时量宽会按回退字体算 */
export async function readyFonts(): Promise<void> {
  const doc = (globalThis as { document?: Document }).document;
  if (!doc?.fonts?.load) return;
  try {
    await Promise.all([
      doc.fonts.load(`40px "ShuobeiKai"`, '史书证阙疑'),
      doc.fonts.load(`600 40px "ShuobeiKai"`, '史书证阙疑'),
    ]);
    await doc.fonts.ready;
  } catch {
    /* 字体加载失败就走回退字族，不挡出图 */
  }
}

export type Ctx = CanvasRenderingContext2D;

/** 字体族可换：小游戏里 `tt.loadFont` 返回的 family 直接顶上来 */
export function fontStack(family?: string | null): string {
  if (!family) return FONT;
  return `"${family}", "Songti SC", "Source Han Serif SC", "SimSun", serif`;
}

export function makeMeasure(ctx: Ctx, family?: string | null) {
  const stack = fontStack(family);
  return (text: string, size: number) => {
    ctx.font = `${size}px ${stack}`;
    return ctx.measureText(text).width;
  };
}

function setFont(ctx: Ctx, size: number, family?: string | null, weight = '400') {
  ctx.font = `${weight} ${size}px ${fontStack(family)}`;
}

function drawRun(ctx: Ctx, run: { text: string; x: number; y: number; fontSize: number; align: CanvasTextAlign }, color: string, family?: string | null) {
  setFont(ctx, run.fontSize, family);
  ctx.fillStyle = color;
  ctx.textAlign = run.align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(run.text, run.x, run.y);
  ctx.textAlign = 'left';
}

function drawRule(ctx: Ctx, y: number, x1: number, x2: number, alpha = 1) {
  ctx.strokeStyle = THEME.rule;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x1, y + 0.5);
  ctx.lineTo(x2, y + 0.5);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawSeal(ctx: Ctx, seal: { x: number; y: number; w: number; h: number; text: string; slantMark?: boolean }, family?: string | null) {
  const { x, y, w, h } = seal;
  ctx.save();
  ctx.strokeStyle = THEME.seal;
  ctx.fillStyle = THEME.seal;
  ctx.globalAlpha = 0.92;
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);

  const chars = Array.from(seal.text);
  const cell = (h - 32) / chars.length;
  const fs = Math.min(w - 26, cell - 8);
  setFont(ctx, fs, family, '600');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((ch, i) => {
    ctx.fillText(ch, x + w / 2, y + 16 + cell * (i + 0.5));
  });

  if (seal.slantMark) {
    ctx.beginPath();
    ctx.arc(x + w - 13, y + 13, 4.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
}

export interface DrawOpts {
  /** 公式脚注；短页关掉 */
  footnote?: boolean;
  /** 字体族：小游戏传 tt.loadFont 的返回值 */
  family?: string | null;
}

export function drawSheet(ctx: Ctx, page: PageModel, spec = LONG_SPEC, opts: DrawOpts = {}) {
  const family = opts.family ?? null;
  const layout = layoutSheet(page, makeMeasure(ctx, family), spec);
  const { width, height, pad } = spec;

  ctx.fillStyle = THEME.paper;
  ctx.fillRect(0, 0, width, height);

  // 纸边：一圈极淡的内框，长图更像一页纸而不是截图
  ctx.strokeStyle = THEME.paperEdge;
  ctx.lineWidth = 2;
  ctx.strokeRect(18.5, 18.5, width - 37, height - 37);

  drawRun(ctx, {
    text: page.era + ' · ' + page.campaign,
    x: pad,
    y: pad + spec.eraSize,
    fontSize: spec.eraSize,
    align: 'left',
  }, THEME.inkSoft, family);
  drawRun(ctx, {
    text: page.title,
    x: pad,
    y: pad + spec.eraSize + spec.titleGap + spec.titleSize,
    fontSize: spec.titleSize,
    align: 'left',
  }, THEME.ink, family);
  drawRule(ctx, layout.ruleY, pad, width - pad);

  // 12 行记事
  for (const row of layout.rows) {
    drawRun(ctx, row.titleRun, THEME.ink, family);
    if (row.blank) {
      drawRun(ctx, { ...row.metaRun, text: '阙如' }, THEME.inkFaint, family);
      drawRun(ctx, row.textRuns[0], THEME.inkFaint, family);
      continue;
    }
    const isRumor = row.meta.startsWith('传闻');
    drawRun(ctx, row.metaRun, isRumor ? THEME.seal : THEME.inkSoft, family);
    for (const t of row.textRuns) drawRun(ctx, t, isRumor ? THEME.inkSoft : THEME.ink, family);
  }

  drawRule(ctx, layout.rows.length ? layout.rows[layout.rows.length - 1].y + layout.rows[layout.rows.length - 1].h + 6 : layout.ruleY + 20, pad, width - pad, 0.7);

  // 四维
  drawRun(ctx, layout.barsTitle, THEME.inkSoft, family);
  for (const bar of layout.bars) {
    drawRun(ctx, bar.labelRun, THEME.inkSoft, family);
    drawRun(ctx, bar.valueRun, THEME.inkSoft, family);
    ctx.fillStyle = THEME.track;
    ctx.fillRect(pad + 62, bar.y, bar.trackW, spec.barH);
    ctx.fillStyle = THEME.fill;
    ctx.fillRect(pad + 62, bar.y, bar.fillW, spec.barH);
  }

  // 证分 + 印
  drawRun(ctx, layout.scoreValue, THEME.ink, family);
  drawRun(ctx, layout.tierRun, THEME.inkSoft, family);
  drawRun(ctx, layout.scoreNote, THEME.inkFaint, family);
  drawSeal(ctx, layout.seal, family);

  // 未尽之言
  drawRun(ctx, layout.closingLabel, THEME.inkSoft, family);
  for (const line of layout.closingLines) drawRun(ctx, line, THEME.ink, family);

  // 公式脚注（给外人看的透明度：这分数怎么来的）
  if (opts.footnote !== false) {
    setFont(ctx, spec.metaSize - 1, family);
    ctx.fillStyle = THEME.inkFaint;
    ctx.textAlign = 'right';
    ctx.fillText(
      `证 = (Σ格分 / 24) × 100 － 5 × 传闻 ${page.counts.rumor}　·　格分 ${page.score.sum} / 24`,
      width - pad,
      layout.signature.y - 30,
    );
    ctx.textAlign = 'left';
  }

  drawRule(ctx, layout.signature.y - 12, pad, width - pad, 0.8);
  drawRun(ctx, layout.signature.nameRun, THEME.ink, family);
  drawRun(ctx, layout.signature.dateRun, THEME.inkSoft, family);

  return layout;
}
