/**
 * 浏览器侧的薄壳：绘制只在 archive/render/sheet.ts 一处（编译后 dist/render/sheet.js），
 * 这里只补浏览器才有的东西——建 canvas、等字体就绪。
 */
import { LONG_SPEC, SHORT_SPEC, drawSheet as drawSheetBase, makeMeasure as makeMeasureBase, readyFonts } from '../dist/render/sheet.js';
import { FONT, THEME } from '../dist/render/theme.js';

export { FONT, THEME, LONG_SPEC, SHORT_SPEC, readyFonts };

export function makeMeasure(ctx) {
  return makeMeasureBase(ctx);
}

export function drawSheet(ctx, page, spec = LONG_SPEC, opts = {}) {
  return drawSheetBase(ctx, page, spec, opts);
}

/** 750×2000 长图，返回 canvas；调用方负责转 blob / 下载 */
export function renderLongImage(page) {
  const canvas = document.createElement('canvas');
  canvas.width = LONG_SPEC.width;
  canvas.height = LONG_SPEC.height;
  drawSheetBase(canvas.getContext('2d'), page, LONG_SPEC);
  return canvas;
}

export function renderShortPage(page) {
  const canvas = document.createElement('canvas');
  canvas.width = SHORT_SPEC.width;
  canvas.height = SHORT_SPEC.height;
  drawSheetBase(canvas.getContext('2d'), page, SHORT_SPEC, { footnote: false });
  return canvas;
}
