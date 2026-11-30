/**
 * 环境探测：抖音(tt) / 微信(wx) / 浏览器(h5)
 * 只读 globalThis，不引引擎，可在 Node 里直接跑。
 */

export type PlatformKind = 'tt' | 'wx' | 'h5';

export interface AnyHost {
  tt?: any;
  wx?: any;
  localStorage?: any;
  navigator?: any;
  document?: any;
  [key: string]: any;
}

/** 判断宿主。显式注入 host 是为了测试：createPlatform({ tt: mock }) */
export function detectKind(host: AnyHost): PlatformKind {
  if (host.tt && typeof host.tt.getSystemInfoSync === 'function') return 'tt';
  if (host.wx && typeof host.wx.getSystemInfoSync === 'function') return 'wx';
  return 'h5';
}

/** 取宿主 API 根对象；h5 返回 null，由调用方降级 */
export function getNative(host: AnyHost, kind: PlatformKind): any {
  if (kind === 'tt') return host.tt;
  if (kind === 'wx') return host.wx;
  return null;
}

/** 小游戏习惯：不抛异常，缺能力就返回 undefined */
export function safeCall<T>(fn: (() => T) | undefined | null, fallback: T): T {
  if (typeof fn !== 'function') return fallback;
  try {
    return fn();
  } catch {
    return fallback;
  }
}
