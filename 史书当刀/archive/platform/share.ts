/**
 * A-13 / A-14 分享：抖音端存档、拉起分享、三个埋点。
 * 平台能力由外部注入（切片用假宿主，真机用 tt.*），这样规则与端能力不互相绑死。
 */
import type { PageModel } from '../core/page.ts';

export type SaveResult = 'ok' | 'denied' | 'fail';
export type ShareResult = 'ok' | 'cancel';

export interface ShareHost {
  /** 长图落相册：真机走 tt.saveImageToPhotosAlbum，失败要能分辨授权拒绝 */
  saveImageToAlbum(png: Uint8Array): Promise<SaveResult>;
  /** 拉起分享面板；payload 由宿主转给 tt.shareAppMessage */
  shareAppMessage(payload: {
    title: string;
    desc: string;
    image: Uint8Array;
  }): Promise<ShareResult>;
  /** 埋点：真机走 tt.reportAnalytics */
  track(event: string, props: Record<string, string | number>): void;
}

export const SHARE_EVENTS = {
  exposure: 'archive_exposure',
  save: 'archive_save',
  share: 'archive_share',
} as const;

export interface ArchiveShare {
  expose(page: PageModel): void;
  save(page: PageModel, png: Uint8Array): Promise<SaveResult>;
  share(page: PageModel, png: Uint8Array): Promise<ShareResult>;
}

function baseProps(page: PageModel): Record<string, string | number> {
  return {
    score: page.score.value,
    tier: page.tier,
    rumors: page.counts.rumor,
    dual: page.counts.dual,
    name_source: page.signature.source,
  };
}

export function createArchiveShare(host: ShareHost): ArchiveShare {
  return {
    expose(page) {
      host.track(SHARE_EVENTS.exposure, baseProps(page));
    },
    async save(page, png) {
      const result = await host.saveImageToAlbum(png);
      host.track(SHARE_EVENTS.save, { ...baseProps(page), result });
      return result;
    },
    async share(page, png) {
      const result = await host.shareAppMessage({
        title: `我的朔北战纪：证 ${page.score.value} · ${page.tierLabel}`,
        desc: `十二格记事，${page.counts.dual} 处双源相证。${page.closing}`,
        image: png,
      });
      host.track(SHARE_EVENTS.share, { ...baseProps(page), result });
      return result;
    },
  };
}
