/**
 * 抖音小游戏的启动逻辑：一块屏、一页史书、一次存相册、一次拉起分享。
 *
 * 与浏览器切的区别只有两处：画布来自 `tt.createCanvas()`，字体家族来自 `tt.loadFont()`。
 * 版式、证分、史库全走 core 那一份，不在这里另算。
 */
import { buildPage, type PageModel } from '../core/page.ts';
import { runOfPreset } from '../core/presets.ts';
import { resolveName } from '../core/name.ts';
import { mulberry32 } from '../core/cards.ts';
import { LONG_SPEC } from '../core/layout.ts';
import { drawSheet } from '../render/sheet.ts';
import { createArchiveShare, type SaveResult, type ShareResult } from './share.ts';
import { createTtCanvasHost, type TtCanvasLike, type TtLike } from './tt-host.ts';

export interface TtGameLike extends TtLike {
  /** 首次调用给屏幕上那块画布 */
  createCanvas(): TtCanvasLike;
  /** 同步方法，返回字体 family 值，失败返回 null（基础库 1.23.0 起） */
  loadFont?(path: string): string | null;
}

export interface BootOptions {
  /** 用哪条自测路径铺一局，默认 example（63.75 · 颂） */
  presetId?: string;
  /** 史官署名，留空走默认库 */
  name?: string;
  /** 字体文件路径（代码包内），默认 fonts/ShuobeiKai.ttf */
  fontPath?: string;
  /** 画完就存相册 */
  autoSave?: boolean;
  /** 存完就拉起分享 */
  autoShare?: boolean;
}

export interface BootResult {
  page: PageModel;
  canvas: TtCanvasLike;
  family: string | null;
  renderMs: number;
  saveState: SaveResult | 'skipped';
  shareState: ShareResult | 'skipped';
  saveNow(): Promise<SaveResult>;
  shareNow(): Promise<ShareResult>;
}

export async function bootGame(tt: TtGameLike, opts: BootOptions = {}): Promise<BootResult> {
  const presetId = opts.presetId ?? 'example';
  const fontPath = opts.fontPath ?? 'fonts/ShuobeiKai.ttf';

  const canvas = tt.createCanvas();
  canvas.width = LONG_SPEC.width;
  canvas.height = LONG_SPEC.height;

  // 字体拿不到就退回系统字族；量宽会跟着变，所以 family 要传进绘制层，别写死
  const family = tt.loadFont ? tt.loadFont(fontPath) : null;

  const page = buildPage({
    cells: runOfPreset(presetId).cells,
    name: resolveName(opts.name ?? '沈砚', mulberry32(11)),
  });

  const ctx = canvas.getContext('2d');
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  drawSheet(ctx, page, LONG_SPEC, { family });
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const renderMs = Math.round((t1 - t0) * 10) / 10;

  const share = createArchiveShare(createTtCanvasHost(tt, canvas, {
    title: `朔北战纪 · 证 ${page.score.value}（${page.tierLabel}）`,
    desc: `十二格记事，${page.counts.dual} 处双源，${page.counts.rumor} 条采信传闻。`,
  }));

  share.expose(page);

  const result: BootResult = {
    page,
    canvas,
    family,
    renderMs,
    saveState: 'skipped',
    shareState: 'skipped',
    saveNow: () => share.save(page, new Uint8Array()),
    shareNow: () => share.share(page, new Uint8Array()),
  };

  // 演示用：画完顺手存一次、分享一次；真机上这两个动作建议挂到按钮上
  if (opts.autoSave !== false) result.saveState = await result.saveNow();
  if (opts.autoShare !== false) result.shareState = await result.shareNow();

  return result;
}
