/**
 * 平台层入口：一处创建，全游戏共用。
 * 引擎层（Boot.ts）只 import 这个文件，不直接摸 tt / wx。
 */

import { createPlatform, describeDegrade, Platform, PlatformOptions } from './api';
import { AdSettings, Ads, AdEvent } from './Ads';
import { ConfigLoader, ConfigLoaderOptions, LoadedConfig, requiredKeysValidator } from './ConfigLoader';
import { computeFraming, DESIGN, Framing, layoutHud, verifyLayout } from './SafeArea';
import { SaveSlot, SaveSlotOptions, CloudSlot } from './Save';
import { Share } from './Share';
import { Tracker, TrackOptions, REQUIRED_EVENTS } from './Track';

export * from './api';
export * from './Ads';
export * from './ConfigLoader';
export * from './Save';
export * from './Track';
export * from './SafeArea';
export { Share };

export interface GameConfigShape {
  version: string;
  ad: {
    unitIds: Record<string, string>;
    perRunLimit: number;
    perDayLimit: number;
  };
  track: { endpoint: string; batchSize: number };
  tuning: Record<string, number>;
}

export interface PlatformStack {
  platform: Platform;
  ads: Ads;
  tracker: Tracker;
  share: Share;
  framing: Framing;
  hud: ReturnType<typeof layoutHud>;
  degradeMessage: string;
}

export interface StackOptions {
  platform?: PlatformOptions;
  ads?: Partial<AdSettings>;
  track?: Partial<TrackOptions>;
  /** 长图渲染，引擎侧注入；没有就退化成"不可分享" */
  renderPoster?: (size: { width: number; height: number }) => Promise<string | null>;
  sessionId?: string;
}

/**
 * 组装平台栈。顺序有讲究：
 * 1) 先建 platform（拿系统信息与能力清单）
 * 2) 再算安全区（HUD 排布依赖它）
 * 3) tracker 先于 ads，广告漏斗才有地方落
 */
export function createStack(host: any = globalThis, config?: Partial<GameConfigShape>, options: StackOptions = {}): PlatformStack {
  const platform = createPlatform(host, options.platform);

  let tracker: Tracker | null = null;
  const ads = new Ads(
    platform,
    {
      unitIds: (config && config.ad && config.ad.unitIds) as any,
      perRunLimit: config?.ad?.perRunLimit ?? 3,
      perDayLimit: config?.ad?.perDayLimit ?? 12,
      ...(options.ads || {}),
    },
    (e: AdEvent) => {
      if (tracker) tracker.trackAd(e);
    },
  );

  const endpoint = config?.track?.endpoint;
  tracker = new Tracker(platform.storage, {
    ...options.track,
    sessionId: options.sessionId,
    sender: options.track?.sender
      ? options.track.sender
      : endpoint
        ? async (batch) => {
            try {
              const res = await (host as any).fetch(endpoint, {
                method: 'POST',
                headers: { 'content-type': 'application/json' },
                body: JSON.stringify({ app: 'yicun-shanhe', events: batch }),
              });
              return !!(res && res.ok);
            } catch {
              return false;
            }
          }
        : undefined,
  });

  const share = new Share({
    platform,
    renderPoster:
      options.renderPoster ||
      (async () => {
        return null;
      }),
  });

  const framing = computeFraming(platform.system, DESIGN);
  const hud = layoutHud(framing);

  return { platform, ads, tracker, share, framing, hud, degradeMessage: describeDegrade(platform) };
}

/** 配置校验规格：少字段/类型错就在启动日志里点名，不上线 */
export const GAME_CONFIG_SPEC: Record<string, 'object' | 'number' | 'string' | 'array' | 'boolean'> = {
  version: 'string',
  ad: 'object',
  track: 'object',
  tuning: 'object',
};

export const validateGameConfig = requiredKeysValidator(GAME_CONFIG_SPEC);

export function makeConfigLoader(
  storage: Platform['storage'],
  fallback: GameConfigShape,
  opts: Partial<ConfigLoaderOptions<GameConfigShape>> = {},
): ConfigLoader<GameConfigShape> {
  return new ConfigLoader<GameConfigShape>(storage, {
    key: 'game_config',
    version: fallback.version,
    fallback,
    validate: validateGameConfig,
    ...opts,
  });
}

export function makeSave<T extends object>(storage: Platform['storage'], opts: SaveSlotOptions<T>): SaveSlot<T> {
  return new SaveSlot<T>(storage, opts);
}

export { computeFraming, layoutHud, verifyLayout, DESIGN };
export type { LoadedConfig, CloudSlot };
