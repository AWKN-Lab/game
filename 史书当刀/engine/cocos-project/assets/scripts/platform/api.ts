import { AnyHost, detectKind, getNative, PlatformKind, safeCall } from './env';

export type Capability =
  | 'storage'
  | 'vibrate'
  | 'login'
  | 'share'
  | 'rewardedAd'
  | 'recorder'
  | 'safeArea'
  | 'toast'
  | 'clipboard';

export interface SafeAreaRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

export interface SystemInfo {
  windowWidth: number;
  windowHeight: number;
  screenWidth: number;
  screenHeight: number;
  pixelRatio: number;
  /** 缺失时由 safeAreaCapability 标记，由 SafeArea.ts 给兜底值 */
  safeArea?: SafeAreaRect;
  brand?: string;
  model?: string;
  platformName?: string;
}

export interface StorageApi {
  get(key: string): unknown;
  set(key: string, value: unknown): void;
  remove(key: string): void;
}

export interface ShareOptions {
  title: string;
  desc?: string;
  imageUrl?: string;
  /** 好友挑战：透传给被挑战方的参数，必须可序列化 */
  query?: string;
  /** 抖音需要 channel 才走对应入口，缺省 video */
  channel?: 'video' | 'article' | 'token';
}

export interface ShareResult {
  ok: boolean;
  reason?: string;
  /** 从 launchOptions.query 带回来的挑战参数（冷启动/热启动都可能） */
  query?: string;
}

export interface RewardedAdCloseResult {
  isEnded: boolean;
}

export interface RewardedAdHandle {
  load(): Promise<void>;
  show(): Promise<void>;
  onClose(cb: (res: RewardedAdCloseResult) => void): void;
  offClose(cb: (res: RewardedAdCloseResult) => void): void;
}

export interface Platform {
  kind: PlatformKind;
  /** 原始宿主 API（tt/wx/h5 的 globalThis），只在有明确封装收益的地方直接摸 */
  native: any;
  system: SystemInfo;
  storage: StorageApi;
  /** 缺失能力清单，启动时上报一次，不每帧判断 */
  missing: Capability[];
  has(cap: Capability): boolean;
  vibrate(ms?: number): void;
  login(): Promise<string | null>;
  share(opts: ShareOptions): Promise<ShareResult>;
  createRewardedAd(unitId: string): RewardedAdHandle | null;
  toast(text: string): void;
  setClipboard(text: string): Promise<boolean>;
  now(): number;
}

export interface PlatformOptions {
  /** h5 模拟广告时长；调试用，默认 900ms */
  h5AdDurationMs?: number;
  now?: () => number;
}

/** h5/Node 兜底存储：同一个进程内共享，模拟"杀进程前写进去了" */
const memoryStore: Map<string, unknown> = new Map();

function createH5Storage(host: AnyHost): StorageApi {
  const ls = host.localStorage;
  const usable = !!ls && typeof ls.getItem === 'function';
  return {
    get(key: string): unknown {
      if (usable) {
        try {
          const raw = ls.getItem(key);
          return raw === null || raw === undefined ? undefined : JSON.parse(raw);
        } catch {
          return undefined;
        }
      }
      return memoryStore.get(key);
    },
    set(key: string, value: unknown): void {
      if (usable) {
        try {
          ls.setItem(key, JSON.stringify(value));
          return;
        } catch {
          /* 配额满等，落到内存 */
        }
      }
      memoryStore.set(key, value);
    },
    remove(key: string): void {
      if (usable) {
        try {
          ls.removeItem(key);
        } catch {
          /* ignore */
        }
      }
      memoryStore.delete(key);
    },
  };
}

function createNativeStorage(native: any): StorageApi {
  return {
    get(key: string): unknown {
      return safeCall(() => native.getStorageSync(key), undefined);
    },
    set(key: string, value: unknown): void {
      safeCall(() => native.setStorageSync(key, value), undefined);
    },
    remove(key: string): void {
      safeCall(() => native.removeStorageSync(key), undefined);
    },
  };
}

function readSystemInfo(native: any): SystemInfo {
  const raw = safeCall<any>(() => native.getSystemInfoSync(), {}) || {};
  const sw = Number(raw.screenWidth || raw.windowWidth || 375);
  const sh = Number(raw.screenHeight || raw.windowHeight || 812);
  const sa = raw.safeArea;
  const safeArea: SafeAreaRect | undefined =
    sa && typeof sa.top === 'number'
      ? {
          left: Number(sa.left || 0),
          top: Number(sa.top || 0),
          right: Number(sa.right || sa.left + (sa.width || sw) || 0),
          bottom: Number(sa.bottom || sa.top + (sa.height || sh) || 0),
        }
      : undefined;
  return {
    windowWidth: Number(raw.windowWidth || sw),
    windowHeight: Number(raw.windowHeight || sh),
    screenWidth: sw,
    screenHeight: sh,
    pixelRatio: Number(raw.pixelRatio || 2),
    safeArea,
    brand: raw.brand,
    model: raw.model,
    platformName: raw.platform,
  };
}

/**
 * h5 的模拟激励视频：给预览板用，行为对齐真机（只有 isEnded 才算看完）。
 * 真机不走到这里，避免"本地能过、真机发不出奖励"。
 */
class H5RewardedAd implements RewardedAdHandle {
  private listeners: Array<(res: RewardedAdCloseResult) => void> = [];
  private timer: any = null;
  private durationMs: number;

  constructor(unitId: string, durationMs: number) {
    this.durationMs = durationMs;
    // eslint-disable-next-line no-console
    console.info('[ads] h5 模拟激励视频', unitId);
  }

  load(): Promise<void> {
    return Promise.resolve();
  }

  show(): Promise<void> {
    return new Promise<void>((resolve) => {
      this.timer = setTimeout(() => {
        this.durationMs = 0;
        this.emit({ isEnded: true });
        resolve();
      }, this.durationMs);
    });
  }

  /** 调试面板按钮：模拟玩家提前关闭 */
  abort(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    this.emit({ isEnded: false });
  }

  onClose(cb: (res: RewardedAdCloseResult) => void): void {
    this.listeners.push(cb);
  }

  offClose(cb: (res: RewardedAdCloseResult) => void): void {
    this.listeners = this.listeners.filter((l) => l !== cb);
  }

  private emit(res: RewardedAdCloseResult): void {
    this.listeners.slice().forEach((cb) => {
      try {
        cb(res);
      } catch (e) {
        /* 单个监听器异常不能打断广告关闭链路 */
      }
    });
  }
}

/** 把 tt/wx 的 createRewardedVideoAd 包成插拔式句柄 */
function wrapNativeAd(native: any, unitId: string): RewardedAdHandle | null {
  const factory = native.createRewardedVideoAd;
  if (typeof factory !== 'function') return null;
  const ad = safeCall<any>(() => factory.call(native, { adUnitId: unitId }), null);
  if (!ad) return null;
  return {
    load: () =>
      new Promise<void>((resolve, reject) => {
        if (typeof ad.load !== 'function') return resolve();
        const p = safeCall<any>(() => ad.load(), null);
        if (p && typeof p.then === 'function') {
          p.then(() => resolve()).catch((e: any) => reject(e));
        } else {
          resolve();
        }
      }),
    show: () =>
      new Promise<void>((resolve, reject) => {
        const p = safeCall<any>(() => ad.show(), null);
        if (p && typeof p.then === 'function') {
          p.then(() => resolve()).catch((e: any) => reject(e));
        } else {
          resolve();
        }
      }),
    onClose: (cb) => safeCall(() => ad.onClose(cb), undefined),
    offClose: (cb) => safeCall(() => ad.offClose(cb), undefined),
  };
}

export function createPlatform(host: AnyHost = globalThis as unknown as AnyHost, options: PlatformOptions = {}): Platform {
  const kind = detectKind(host);
  const native = getNative(host, kind);
  const missings: Capability[] = [];

  const mark = (cap: Capability, ok: boolean): boolean => {
    if (!ok && missings.indexOf(cap) < 0) missings.push(cap);
    return ok;
  };

  const storage: StorageApi = kind === 'h5' ? createH5Storage(host) : createNativeStorage(native);
  mark('storage', true);

  const system: SystemInfo = kind === 'h5'
    ? {
        windowWidth: safeCall(() => Number(host.innerWidth || 375), 375),
        windowHeight: safeCall(() => Number(host.innerHeight || 812), 812),
        screenWidth: safeCall(() => Number(host.screen && host.screen.width || 375), 375),
        screenHeight: safeCall(() => Number(host.screen && host.screen.height || 812), 812),
        pixelRatio: safeCall(() => Number(host.devicePixelRatio || 1), 1),
        safeArea: undefined,
        platformName: 'h5',
      }
    : readSystemInfo(native);

  mark('safeArea', !!system.safeArea);
  mark('vibrate', typeof native?.vibrateShort === 'function');
  mark('login', typeof native?.login === 'function');
  mark('share', typeof native?.shareAppMessage === 'function');
  mark('rewardedAd', typeof native?.createRewardedVideoAd === 'function');
  mark('recorder', typeof native?.getGameRecorderManager === 'function');
  mark('toast', typeof native?.showToast === 'function');
  mark('clipboard', typeof native?.setClipboardData === 'function');

  const platform: Platform = {
    kind,
    native: kind === 'h5' ? (host as any) : native,
    system,
    storage,
    missing: missings,
    has: (cap: Capability) => missings.indexOf(cap) < 0,
    vibrate(ms?: number): void {
      if (kind === 'h5') return;
      safeCall(() => native.vibrateShort({ type: (ms || 0) > 20 ? 'heavy' : 'medium' }), undefined);
    },
    login(): Promise<string | null> {
      return new Promise<string | null>((resolve) => {
        if (!platform.has('login')) return resolve(null);
        safeCall(
          () =>
            native.login({
              success: (res: any) => resolve(String((res && res.code) || '')),
              fail: () => resolve(null),
            }),
          undefined,
        );
      });
    },
    share(opts: ShareOptions): Promise<ShareResult> {
      return new Promise<ShareResult>((resolve) => {
        if (!platform.has('share')) return resolve({ ok: false, reason: 'no-capability' });
        safeCall(
          () =>
            native.shareAppMessage({
              title: opts.title,
              desc: opts.desc,
              imageUrl: opts.imageUrl,
              query: opts.query || '',
              channel: opts.channel || 'video',
              success: () => resolve({ ok: true }),
              fail: (e: any) => resolve({ ok: false, reason: String((e && e.errMsg) || e) }),
            }),
          undefined,
        );
      });
    },
    createRewardedAd(unitId: string): RewardedAdHandle | null {
      if (kind === 'h5') return new H5RewardedAd(unitId, options.h5AdDurationMs ?? 900);
      if (!platform.has('rewardedAd')) return null;
      return wrapNativeAd(native, unitId);
    },
    toast(text: string): void {
      if (!platform.has('toast')) return;
      safeCall(() => native.showToast({ title: text, icon: 'none', duration: 1500 }), undefined);
    },
    setClipboard(text: string): Promise<boolean> {
      return new Promise<boolean>((resolve) => {
        if (!platform.has('clipboard')) return resolve(false);
        safeCall(
          () =>
            native.setClipboardData({
              data: text,
              success: () => resolve(true),
              fail: () => resolve(false),
            }),
          undefined,
        );
      });
    },
    now: options.now || (() => Date.now()),
  };

  return platform;
}

/** 启动时一次性打印降级清单，方便真机上定位"广告拉不起来"是哪一层缺 */
export function describeDegrade(platform: Platform): string {
  if (platform.missing.length === 0) return `platform=${platform.kind} all capabilities ok`;
  return `platform=${platform.kind} degraded: ${platform.missing.join(', ')}`;
}
