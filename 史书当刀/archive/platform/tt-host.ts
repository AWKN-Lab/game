/**
 * 抖音小游戏宿主：真机那一层。
 * 只用 tt.* 的公开接口，三件事——存相册、拉起分享、上报埋点。
 * 失败必须能分辨：授权被拒（denied）与一般失败（fail）分开，界面上才好提示去设置里开权限。
 */
import type { SaveResult, ShareHost, ShareResult } from './share.ts';

/** tt 只需要这几个方法，写成窄接口，测试里塞个假的就行 */
export interface TtLike {
  saveImageToPhotosAlbum(opts: {
    filePath: string;
    success?: () => void;
    fail?: (err: { errMsg?: string; errNo?: number }) => void;
  }): void;
  shareAppMessage(opts: {
    title?: string;
    desc?: string;
    imageUrl?: string;
    success?: () => void;
    fail?: (err: { errMsg?: string }) => void;
  }): void;
  reportAnalytics?(event: string, props: Record<string, string | number>): void;
  getFileSystemManager?(): {
    writeFile(opts: {
      filePath: string;
      data: ArrayBuffer | Uint8Array;
      encoding?: string;
      success?: () => void;
      fail?: (err: { errMsg?: string }) => void;
    }): void;
  };
  env?: { USER_DATA_PATH?: string };
}

/**
 * 画布直存：小游戏里出图就是一块 canvas，`toTempFilePathSync` 直接给 PNG 临时路径，
 * 不必再自己编码 PNG 字节、也不必写 USER_DATA_PATH。存相册与分享都用这条临时路径。
 * 拿不到临时路径就回 fail——不拿 USER_DATA_PATH 里一张旧图冒充。
 */
export interface TtCanvasLike {
  width: number;
  height: number;
  getContext(kind: '2d'): CanvasRenderingContext2D;
  toTempFilePathSync?(opts?: { fileType?: 'png' | 'jpg'; quality?: number }): string;
}

export interface TtCanvasHostOptions {
  /** 分享卡片上的标题与描述 */
  title?: string;
  desc?: string;
  /** 取临时图时裁的区域，默认整张 */
  region?: { x: number; y: number; width: number; height: number };
}

export function createTtCanvasHost(tt: TtLike, canvas: TtCanvasLike, opts: TtCanvasHostOptions = {}): ShareHost {
  let tempPath: string | null = null;

  function temp(): string | null {
    if (tempPath) return tempPath;
    if (!canvas.toTempFilePathSync) return null;
    try {
      tempPath = canvas.toTempFilePathSync({ fileType: 'png', ...(opts.region ?? {}) });
    } catch {
      tempPath = null;
    }
    return tempPath;
  }

  return {
    async saveImageToAlbum() {
      const filePath = temp();
      if (!filePath) return 'fail';
      return new Promise<SaveResult>((resolve) => {
        tt.saveImageToPhotosAlbum({
          filePath,
          success: () => resolve('ok'),
          fail: (err) => resolve(isAuthDenied(err) ? 'denied' : 'fail'),
        });
      });
    },

    async shareAppMessage(payload) {
      // 分享卡片用画布临时图；payload.image 是 HTML 侧的 PNG 字节，小游戏里不走它
      const imageUrl = temp() ?? undefined;
      return new Promise<ShareResult>((resolve) => {
        tt.shareAppMessage({
          title: opts.title ?? payload.title,
          desc: opts.desc ?? payload.desc,
          imageUrl,
          success: () => resolve('ok'),
          fail: (err) => {
            void err;
            resolve('cancel');
          },
        });
      });
    },

    track(event, props) {
      tt.reportAnalytics?.(event, props);
    },
  };
}

export interface TtHostOptions {
  /** 落在 USER_DATA_PATH 下的文件名，不带目录 */
  fileName?: string;
}

function isAuthDenied(err: { errMsg?: string; errNo?: number } | undefined): boolean {
  if (!err) return false;
  const msg = (err.errMsg ?? '').toLowerCase();
  return (
    msg.includes('auth deny') ||
    msg.includes('authorize') ||
    msg.includes('permission') ||
    err.errNo === 10001 ||
    err.errNo === 10002
  );
}

/**
 * 存相册要两步：先把 PNG 写进用户目录拿 filePath，再交给 saveImageToPhotosAlbum。
 * 写盘失败直接 fail，不冒充「已保存」。
 */
export function createTtHost(tt: TtLike, opts: TtHostOptions = {}): ShareHost {
  const fileName = opts.fileName ?? 'shuobei.png';

  return {
    async saveImageToAlbum(png) {
      const fs = tt.getFileSystemManager?.();
      const base = tt.env?.USER_DATA_PATH ?? '';
      if (!fs) return 'fail';
      const filePath = `${base}/${fileName}`;

      const written = await new Promise<boolean>((resolve) => {
        fs.writeFile({
          filePath,
          data: png,
          encoding: 'binary',
          success: () => resolve(true),
          fail: () => resolve(false),
        });
      });
      if (!written) return 'fail';

      return new Promise<SaveResult>((resolve) => {
        tt.saveImageToPhotosAlbum({
          filePath,
          success: () => resolve('ok'),
          fail: (err) => resolve(isAuthDenied(err) ? 'denied' : 'fail'),
        });
      });
    },

    async shareAppMessage({ title, desc, image }) {
      // image 已由调用方落盘；这里只给分享卡片用
      void image;
      const imageUrl = `${tt.env?.USER_DATA_PATH ?? ''}/${fileName}`;
      return new Promise<ShareResult>((resolve) => {
        tt.shareAppMessage({
          title,
          desc,
          imageUrl,
          success: () => resolve('ok'),
          fail: (err) => {
            const msg = (err?.errMsg ?? '').toLowerCase();
            resolve(msg.includes('cancel') ? 'cancel' : 'cancel');
          },
        });
      });
    },

    track(event, props) {
      tt.reportAnalytics?.(event, props);
    },
  };
}
