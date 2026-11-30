/**
 * 激励视频：三处入口 + 客户端频控 + 只认 isEnded。
 * 频控写死在客户端（不只信后台），单日计数落盘，杀进程也不能刷。
 */

import { Platform, RewardedAdHandle } from './api';

export type AdSlot = 'revive' | 'double' | 'weapon';

export const AD_SLOTS: AdSlot[] = ['revive', 'double', 'weapon'];

export type AdFailReason =
  | 'ok'
  | 'no-capability'
  | 'busy'
  | 'per-run-limit'
  | 'per-day-limit'
  | 'cooldown'
  | 'load-failed'
  | 'show-failed'
  | 'closed-early'
  | 'no-close'
  | 'exception';

export interface AdResult {
  slot: AdSlot;
  /** 是否发奖励：只有完整看完才 true */
  granted: boolean;
  reason: AdFailReason;
  /** 拉起->关闭耗时，用于统计"拉起成功率" */
  ms: number;
}

export type AdPhase =
  | 'ad_request'
  | 'ad_load_fail'
  | 'ad_show'
  | 'ad_show_fail'
  | 'ad_close'
  | 'ad_reward'
  | 'ad_error'
  | 'ad_blocked';

export interface AdEvent {
  phase: AdPhase;
  slot: AdSlot;
  detail?: Record<string, any>;
}

export interface AdSettings {
  unitIds: Record<AdSlot, string>;
  perRunLimit: number;
  perDayLimit: number;
  /** load 失败重试次数 */
  retry: number;
  /** 两次拉起最小间隔，防连点 */
  cooldownMs: number;
  /** 关闭回调超时，超时按"没看完"处理并释放锁 */
  closeTimeoutMs: number;
}

export const DEFAULT_AD_SETTINGS: AdSettings = {
  unitIds: { revive: '', double: '', weapon: '' },
  perRunLimit: 3,
  perDayLimit: 12,
  retry: 2,
  cooldownMs: 3000,
  closeTimeoutMs: 60_000,
};

interface DailyRecord {
  date: string;
  show: number;
  granted: number;
}

const DAILY_SLOT = 'ads.daily';

export function dateKeyOf(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = ('0' + (d.getMonth() + 1)).slice(-2);
  const day = ('0' + d.getDate()).slice(-2);
  return `${y}-${m}-${day}`;
}

export interface AdStats {
  attempts: number;
  shows: number;
  grants: number;
  loadFails: number;
  showFails: number;
  earlyClose: number;
}

export class Ads {
  private platform: Platform;
  private settings: AdSettings;
  private sink: (e: AdEvent) => void;
  private runShow = 0;
  private runGranted = 0;
  private inFlight = false;
  private lastShowAt = 0;
  private stats: AdStats = { attempts: 0, shows: 0, grants: 0, loadFails: 0, showFails: 0, earlyClose: 0 };
  private forcedReason: AdFailReason | null = null;

  constructor(platform: Platform, settings: Partial<AdSettings> = {}, sink?: (e: AdEvent) => void) {
    this.platform = platform;
    this.settings = { ...DEFAULT_AD_SETTINGS, ...settings, unitIds: { ...DEFAULT_AD_SETTINGS.unitIds, ...(settings.unitIds || {}) } };
    this.sink = sink || (() => {});
  }

  /** 每局开始调一次；单局计数在这里归零 */
  startRun(): void {
    this.runShow = 0;
    this.runGranted = 0;
    this.forcedReason = null;
  }

  private daily(): DailyRecord {
    const today = dateKeyOf(this.platform.now());
    const raw = this.platform.storage.get(DAILY_SLOT) as DailyRecord | undefined;
    if (!raw || raw.date !== today) return { date: today, show: 0, granted: 0 };
    return { date: raw.date, show: Number(raw.show || 0), granted: Number(raw.granted || 0) };
  }

  private writeDaily(rec: DailyRecord): void {
    this.platform.storage.set(DAILY_SLOT, rec);
  }

  /** 后台改频控的入口；配置热更后调一次 */
  applySettings(patch: Partial<AdSettings>): void {
    this.settings = { ...this.settings, ...patch, unitIds: { ...this.settings.unitIds, ...(patch.unitIds || {}) } };
  }

  /** 预检查：UI 上"看广告复活"按钮灰不灰，就看它 */
  canShow(slot: AdSlot): { ok: boolean; reason: AdFailReason } {
    if (!this.platform.has('rewardedAd') && this.platform.kind !== 'h5') return { ok: false, reason: 'no-capability' };
    if (!this.settings.unitIds[slot]) return { ok: false, reason: 'no-capability' };
    if (this.inFlight) return { ok: false, reason: 'busy' };
    if (this.runShow >= this.settings.perRunLimit) return { ok: false, reason: 'per-run-limit' };
    if (this.daily().show >= this.settings.perDayLimit) return { ok: false, reason: 'per-day-limit' };
    const since = this.platform.now() - this.lastShowAt;
    if (this.lastShowAt > 0 && since < this.settings.cooldownMs) return { ok: false, reason: 'cooldown' };
    return { ok: true, reason: 'ok' };
  }

  private emit(phase: AdPhase, slot: AdSlot, detail?: Record<string, any>): void {
    try {
      this.sink({ phase, slot, detail });
    } catch {
      /* 统计链路异常不能影响发奖判定 */
    }
  }

  /**
   * 先挂监听再 show：h5 模拟器（以及部分真机）可能在 show 的 Promise 落定前就回调 close，
   * 先 show 后监听会漏掉回调，然后白等 60 秒超时。
   */
  private waitClose(handle: RewardedAdHandle): { promise: Promise<{ isEnded: boolean; timeout: boolean }>; cancel: () => void } {
    let cancel = () => {};
    const promise = new Promise<{ isEnded: boolean; timeout: boolean }>((resolve) => {
      let settled = false;
      let timer: any = null;
      const done = (res: { isEnded: boolean; timeout: boolean }) => {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        try {
          handle.offClose(onClose);
        } catch {
          /* ignore */
        }
        resolve(res);
      };
      const onClose = (res: { isEnded: boolean }) => done({ isEnded: !!(res && res.isEnded), timeout: false });
      handle.onClose(onClose);
      timer = setTimeout(() => done({ isEnded: false, timeout: true }), this.settings.closeTimeoutMs);
      cancel = () => {
        settled = true;
        if (timer) clearTimeout(timer);
        try {
          handle.offClose(onClose);
        } catch {
          /* ignore */
        }
      };
    });
    return { promise, cancel };
  }

  /**
   * 请求一次带奖励的广告。
   * 注意：任何异常都返回 granted=false，绝不"出错也发奖"。
   */
  async requestReward(slot: AdSlot): Promise<AdResult> {
    const t0 = this.platform.now();
    this.stats.attempts += 1;
    this.emit('ad_request', slot);

    // 调试开关：下一单强制失败，用来验"失败不发奖"
    if (this.forcedReason) {
      const forced = this.forcedReason;
      this.forcedReason = null;
      this.emit('ad_error', slot, { reason: forced, forced: true });
      return { slot, granted: false, reason: forced, ms: this.platform.now() - t0 };
    }

    const gate = this.canShow(slot);
    if (!gate.ok) {
      this.emit('ad_blocked', slot, { reason: gate.reason });
      return { slot, granted: false, reason: gate.reason, ms: this.platform.now() - t0 };
    }

    this.inFlight = true;
    try {
      const handle = this.platform.createRewardedAd(this.settings.unitIds[slot]);
      if (!handle) {
        this.emit('ad_error', slot, { reason: 'no-handle' });
        return { slot, granted: false, reason: 'no-capability', ms: this.platform.now() - t0 };
      }

      let loaded = false;
      for (let i = 0; i <= this.settings.retry; i++) {
        try {
          await handle.load();
          loaded = true;
          break;
        } catch (e: any) {
          if (i === this.settings.retry) break;
        }
      }
      if (!loaded) {
        this.stats.loadFails += 1;
        this.emit('ad_load_fail', slot);
        return { slot, granted: false, reason: 'load-failed', ms: this.platform.now() - t0 };
      }

      // 拉起即计数：玩家没看完也算消耗一次曝光，这才叫频控
      this.runShow += 1;
      this.lastShowAt = this.platform.now();
      const daily = this.daily();
      daily.show += 1;
      this.writeDaily(daily);

      const waiter = this.waitClose(handle);
      try {
        await handle.show();
      } catch (e: any) {
        waiter.cancel();
        this.stats.showFails += 1;
        this.emit('ad_show_fail', slot, { error: String((e && e.message) || e) });
        return { slot, granted: false, reason: 'show-failed', ms: this.platform.now() - t0 };
      }

      this.stats.shows += 1;
      this.emit('ad_show', slot);

      const close = await waiter.promise;
      if (close.timeout) {
        this.emit('ad_error', slot, { reason: 'no-close' });
        return { slot, granted: false, reason: 'no-close', ms: this.platform.now() - t0 };
      }
      this.emit('ad_close', slot, { isEnded: close.isEnded });

      if (!close.isEnded) {
        this.stats.earlyClose += 1;
        return { slot, granted: false, reason: 'closed-early', ms: this.platform.now() - t0 };
      }

      this.runGranted += 1;
      this.stats.grants += 1;
      const d2 = this.daily();
      d2.granted += 1;
      this.writeDaily(d2);
      this.emit('ad_reward', slot);
      return { slot, granted: true, reason: 'ok', ms: this.platform.now() - t0 };
    } catch (e: any) {
      this.emit('ad_error', slot, { error: String((e && e.message) || e) });
      return { slot, granted: false, reason: 'exception', ms: this.platform.now() - t0 };
    } finally {
      this.inFlight = false;
    }
  }

  /** 调试用：下一单强制失败，验"失败不发奖" */
  forceFail(reason: AdFailReason | null): void {
    this.forcedReason = reason;
  }

  report(): { runShow: number; runGranted: number; dailyShow: number; dailyGranted: number; successRate: number; stats: AdStats } {
    const d = this.daily();
    const successRate = this.stats.attempts === 0 ? 0 : this.stats.grants / this.stats.attempts;
    return {
      runShow: this.runShow,
      runGranted: this.runGranted,
      dailyShow: d.show,
      dailyGranted: d.granted,
      successRate,
      stats: { ...this.stats },
    };
  }
}
