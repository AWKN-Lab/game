/**
 * 埋点：六事件 + 广告漏斗。
 * 关键取舍：先落本地队列再发，发失败就留在队列里；
 * 小游戏被杀进程很常见，"数据丢了"比"数据晚到"严重得多。
 */

import { StorageApi } from './api';
import { AdEvent } from './Ads';

export const REQUIRED_EVENTS = ['run_start', 'level_up', 'death', 'run_end', 'share', 'ad_show'] as const;
export type RequiredEvent = (typeof REQUIRED_EVENTS)[number];

export interface TrackRecord {
  seq: number;
  t: number;
  e: string;
  s: string;
  p?: Record<string, any>;
}

export interface TrackOptions {
  sessionId?: string;
  batchSize?: number;
  flushIntervalMs?: number;
  /** 队列上限，超了丢最老的（保最新，便于看"这一局怎么死的"） */
  maxQueue?: number;
  sender?: (batch: TrackRecord[]) => Promise<boolean> | boolean;
  now?: () => number;
}

const QUEUE_SLOT = 'track.queue';
const SEQ_SLOT = 'track.seq';

export class Tracker {
  private storage: StorageApi;
  private queue: TrackRecord[] = [];
  private seq = 0;
  private sessionId: string;
  private opts: TrackOptions;
  private lastFlush = 0;
  private inflight = false;
  private delivered = 0;
  private failedFlush = 0;

  constructor(storage: StorageApi, options: TrackOptions = {}) {
    this.storage = storage;
    this.opts = {
      batchSize: 12,
      flushIntervalMs: 5000,
      maxQueue: 200,
      ...options,
    };
    this.sessionId = options.sessionId || this.makeSessionId();
    this.restore();
  }

  private makeSessionId(): string {
    const n = Math.floor(Math.random() * 1e9).toString(36);
    return `s_${((this.opts.now || Date.now)()).toString(36)}_${n}`;
  }

  get session(): string {
    return this.sessionId;
  }

  get pending(): number {
    return this.queue.length;
  }

  get sent(): number {
    return this.delivered;
  }

  /** 冷启动补发上一局没发出去的事件 */
  private restore(): void {
    const raw = this.storage.get(QUEUE_SLOT);
    if (Array.isArray(raw)) {
      this.queue = (raw as TrackRecord[]).filter((r) => !!r && typeof r.e === 'string').slice(-(this.opts.maxQueue as number));
    }
    const s = this.storage.get(SEQ_SLOT);
    this.seq = typeof s === 'number' ? s : 0;
  }

  private persist(): void {
    this.storage.set(QUEUE_SLOT, this.queue.slice(-(this.opts.maxQueue as number)));
    this.storage.set(SEQ_SLOT, this.seq);
  }

  track(event: string, params?: Record<string, any>): TrackRecord {
    const rec: TrackRecord = {
      seq: ++this.seq,
      t: (this.opts.now || Date.now)(),
      e: event,
      s: this.sessionId,
      p: params,
    };
    this.queue.push(rec);
    if (this.queue.length > (this.opts.maxQueue as number)) {
      this.queue.splice(0, this.queue.length - (this.opts.maxQueue as number));
    }
    this.persist();
    return rec;
  }

  /** 广告漏斗直接接 Ads 的 sink，避免各写一份 */
  trackAd(e: AdEvent): void {
    this.track(e.phase, { slot: e.slot, ...(e.detail || {}) });
    if (e.phase === 'ad_show') this.track('ad_show', { slot: e.slot });
  }

  /** 由主循环每帧（或每 1 秒）调一次；到点或攒够就发 */
  tick(): void {
    const now = (this.opts.now || Date.now)();
    if (this.queue.length >= (this.opts.batchSize as number)) {
      void this.flush();
      return;
    }
    if (now - this.lastFlush >= (this.opts.flushIntervalMs as number)) {
      void this.flush();
    }
  }

  /** 切后台必须同步刷一次，抖音小游戏切后台后进程随时可能没 */
  async onHide(): Promise<boolean> {
    return this.flush();
  }

  async flush(force = false): Promise<boolean> {
    if (this.inflight && !force) return false;
    if (this.queue.length === 0) return true;
    if (!this.opts.sender) {
      // 没有上送通道（本地/预览板）：保留队列，等真机通道接上
      return false;
    }
    this.inflight = true;
    const batch = this.queue.slice(0, this.opts.batchSize as number);
    try {
      const ok = await this.opts.sender(batch);
      if (ok) {
        // 发送成功才出队，且按 seq 精确移除，避免并发时误删新事件
        const seqs = batch.map((b) => b.seq);
        this.queue = this.queue.filter((r) => seqs.indexOf(r.seq) < 0);
        this.delivered += batch.length;
        this.persist();
        this.lastFlush = (this.opts.now || Date.now)();
        return true;
      }
      this.failedFlush += 1;
      return false;
    } catch {
      this.failedFlush += 1;
      return false;
    } finally {
      this.inflight = false;
    }
  }

  /** 六事件齐不齐，提审前跑一遍 */
  audit(): { pass: boolean; missing: string[]; counts: Record<string, number> } {
    const counts: Record<string, number> = {};
    this.queue.forEach((r) => {
      counts[r.e] = (counts[r.e] || 0) + 1;
    });
    const missing = REQUIRED_EVENTS.filter((e) => !counts[e]);
    return { pass: missing.length === 0, missing, counts };
  }
}
