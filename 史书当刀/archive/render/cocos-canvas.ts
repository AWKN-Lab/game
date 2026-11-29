/**
 * 用节点规格再画一遍：这是 A-12「与 HTML 版像素级近似」的对照光栅器。
 * 只吃 CocosNodeSpec（左下原点、锚点、字号、颜色），不碰 layout.ts 的中间结构，
 * 因此任何坐标换算错误都会在对照图里露出来。
 */
import type { CocosNodeSpec } from './cocos-adapter.ts';
import { FONT } from './theme.ts';

export function drawNodes(ctx: CanvasRenderingContext2D, nodes: CocosNodeSpec[], width: number, height: number, paper = '#f5f0e4') {
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'alphabetic';

  for (const n of nodes) {
    if (n.kind === 'Graphics') {
      const top = height - n.y - n.h;
      if (n.strokeWidth) {
        const inset = n.inset ?? 0;
        ctx.strokeStyle = n.color;
        ctx.lineWidth = n.strokeWidth;
        ctx.strokeRect(n.x + inset, top + inset, n.w - inset * 2, n.h - inset * 2);
      } else {
        ctx.fillStyle = n.color;
        ctx.fillRect(n.x, Math.round(top), n.w, n.h);
      }
      continue;
    }
    const baseline = height - n.y;
    ctx.font = `${n.fontSize ?? 16}px ${FONT}`;
    ctx.fillStyle = n.color;
    ctx.textAlign = n.align;
    ctx.fillText(n.text ?? '', n.x, baseline);
  }
  ctx.textAlign = 'left';
}

/** 两张同尺寸图逐像素比：返回均值差与「明显不同」像素占比（阈值 24/255） */
export function diffCanvases(a: CanvasRenderingContext2D, b: CanvasRenderingContext2D, width: number, height: number) {
  const da = a.getImageData(0, 0, width, height).data;
  const db = b.getImageData(0, 0, width, height).data;
  let sum = 0;
  let worst = 0;
  let off = 0;
  for (let i = 0; i < da.length; i += 4) {
    const dr = Math.abs(da[i] - db[i]);
    const dg = Math.abs(da[i + 1] - db[i + 1]);
    const dbl = Math.abs(da[i + 2] - db[i + 2]);
    const d = (dr + dg + dbl) / 3;
    sum += d;
    if (d > 24) off += 1;
    if (d > worst) worst = d;
  }
  const px = da.length / 4;
  return {
    mean: sum / px,
    ratio: off / px,
    worst,
  };
}
