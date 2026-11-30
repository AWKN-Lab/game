/**
 * 分享：史书长图 / 录屏 / 好友挑战。
 * 长图必须是 canvas 截取（不能是 DOM），因为小游戏里没有 DOM——
 * 由引擎层注入 renderPoster，这里只负责落相册 + 拉起分享 + 收回调。
 */

import { Platform, ShareResult } from './api';
import { safeCall } from './env';

export type ShareChannel = 'poster' | 'recording' | 'challenge';

export interface ShareContext {
  platform: Platform;
  /** 750×2000 的史书长图：引擎侧把相机渲到 RenderTexture 再导出临时文件 */
  renderPoster: (size: { width: number; height: number }) => Promise<string | null>;
}

export interface PosterResult extends ShareResult {
  savedToAlbum: boolean;
  filePath?: string;
}

const POSTER_SIZE = { width: 750, height: 2000 };

export class Share {
  private ctx: ShareContext;
  private platform: Platform;

  constructor(ctx: ShareContext) {
    this.ctx = ctx;
    this.platform = ctx.platform;
  }

  /** 长图：先落相册（失败也继续），再拉起分享 */
  async sharePoster(title: string, query?: string): Promise<PosterResult> {
    const filePath = await this.ctx.renderPoster(POSTER_SIZE).catch(() => null);
    if (!filePath) {
      return { ok: false, reason: 'poster-render-failed', savedToAlbum: false };
    }

    const savedToAlbum = await this.saveToAlbum(filePath);
    const share = await this.platform.share({ title, imageUrl: filePath, query, channel: 'article' });
    return { ok: share.ok, reason: share.reason, savedToAlbum, filePath };
  }

  private saveToAlbum(filePath: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      const native = this.platform.native;
      if (!native || typeof native.saveImageToPhotosAlbum !== 'function') return resolve(false);
      safeCall(
        () =>
          native.saveImageToPhotosAlbum({
            filePath,
            success: () => resolve(true),
            fail: () => resolve(false),
          }),
        undefined,
      );
    });
  }

  /**
   * 录屏：抖音 tt.getGameRecorderManager，停止后回传 videoPath。
   * 缺能力直接返回 no-capability，不占玩家一次点击。
   */
  async shareRecording(title: string): Promise<ShareResult> {
    const native = this.platform.native;
    const mgr = safeCall<any>(() => native.getGameRecorderManager(), null);
    if (!mgr) return { ok: false, reason: 'no-recorder' };

    return new Promise<ShareResult>((resolve) => {
      let stopped = false;
      const onStop = (res: any) => {
        if (stopped) return;
        stopped = true;
        const videoPath = String((res && (res.videoPath || res.videoFilePath)) || '');
        if (!videoPath) return resolve({ ok: false, reason: 'no-video-path' });
        void this.platform
          .share({ title, channel: 'video', imageUrl: videoPath })
          .then((r) => resolve(r));
      };

      safeCall(() => mgr.onStop(onStop), undefined);
      safeCall(() => mgr.start({ duration: 30 }), undefined);
      setTimeout(() => {
        safeCall(() => mgr.stop(), undefined);
      }, 1200);
    });
  }

  /** 好友挑战：参数必须小且可解析，服务端不需要参与 */
  async shareChallenge(score: number, phraseId: number, title: string): Promise<ShareResult> {
    const query = `c=challenge&sc=${Math.max(0, Math.round(score))}&ph=${Math.max(0, Math.round(phraseId))}`;
    return this.platform.share({ title, query, channel: 'video' });
  }

  /** 被挑战方：冷启动/热启动都要读，热启动走 onShow 的回调 */
  parseChallenge(): { score: number; phraseId: number } | null {
    const native = this.platform.native;
    const launch = safeCall<any>(() => native.getLaunchOptionsSync(), null);
    if (!launch || !launch.query) return null;
    if (typeof launch.query === 'object') {
      if (String(launch.query.c || '') !== 'challenge') return null;
      const score = Number(launch.query.sc);
      if (!isFinite(score)) return null;
      return { score, phraseId: Number(launch.query.ph) || 0 };
    }
    const raw = String(launch.query);
    if (!raw) return null;
    const parsed: Record<string, string> = {};
    raw.split('&').forEach((kv) => {
      const pair = kv.split('=');
      if (pair[0]) parsed[pair[0]] = decodeURIComponent(pair[1] || '');
    });
    if (parsed.c !== 'challenge') return null;
    return { score: Number(parsed.sc) || 0, phraseId: Number(parsed.ph) || 0 };
  }

  /**
   * 右上角"..."菜单的被动转发：不带 handler 的话分享出去没有标题和图，
   * 审核会看成"分享功能不可用"。
   */
  registerMenuShare(payload: { title: string; imageUrl?: string; query?: string }): void {
    const native = this.platform.native;
    if (!native || typeof native.onShareAppMessage !== 'function') return;
    safeCall(
      () =>
        native.onShareAppMessage(() => ({
          title: payload.title,
          imageUrl: payload.imageUrl,
          query: payload.query,
        })),
      undefined,
    );
  }

  /** 挑战入口是否应该出现在结算页 */
  canChallenge(): boolean {
    return this.platform.kind !== 'h5' && this.platform.has('share');
  }
}
