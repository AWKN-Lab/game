/**
 * 存档：本地同步写 + 云端兜底。
 * 设计取舍：这游戏一局 8 分钟，存档点很少（开局/升级/死亡/结算），
 * 所以走"每次 save 同步落盘"，不做节流，换"杀进程不丢"这条硬验收。
 */

import { StorageApi } from './api';

export interface CloudSlot {
  pull(): Promise<{ payload: any; updatedAt: number } | null>;
  push(payload: any, updatedAt: number): Promise<boolean>;
}

export interface SaveSlotOptions<T> {
  key: string;
  version: number;
  defaults: T;
  /** 老版本迁移；返回 null 表示迁移失败，按 defaults 起新档 */
  migrate?: (raw: any, fromVersion: number) => T | null;
  cloud?: CloudSlot;
  now?: () => number;
  /** 单档上限（字节，按 JSON 长度粗算）。超了就只留核心字段，避免把存档写爆 */
  maxBytes?: number;
}

interface Envelope {
  v: number;
  u: number;
  /** FNV-1a，用来识别"写了一半被杀进程"的残缺档 */
  c: string;
  p: any;
}

export type LoadResult = 'ok' | 'migrated' | 'corrupt' | 'empty';

function hash(input: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
  }
  return ('0000000' + h.toString(16)).slice(-8);
}

function sizeOf(v: any): number {
  try {
    return JSON.stringify(v).length;
  } catch {
    return 0;
  }
}

export class SaveSlot<T extends object> {
  private opts: SaveSlotOptions<T>;
  private storage: StorageApi;
  private data: T;
  private version: number;
  private updatedAt = 0;
  private dirty = false;
  private lastResult: LoadResult = 'empty';
  private lastProblem = '';

  constructor(storage: StorageApi, opts: SaveSlotOptions<T>) {
    this.storage = storage;
    this.opts = { maxBytes: 256 * 1024, ...opts };
    this.version = opts.version;
    this.data = { ...(opts.defaults as any) } as T;
  }

  get value(): T {
    return this.data;
  }

  get loadResult(): LoadResult {
    return this.lastResult;
  }

  get problem(): string {
    return this.lastProblem;
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  /** 读档：坏了不崩，先备份残档再起新档，便于线上排查 */
  load(): T {
    const raw = this.storage.get(this.opts.key);
    this.lastProblem = '';
    // tt.getStorageSync 在 key 不存在时返回空串，不能当成"读到坏档"
    if (raw === undefined || raw === null || raw === '') {
      this.lastResult = 'empty';
      this.data = { ...(this.opts.defaults as any) } as T;
      this.updatedAt = 0;
      return this.data;
    }
    if (typeof raw !== 'object' || Array.isArray(raw)) {
      return this.recover(raw, '存档不是对象');
    }
    const env = raw as Partial<Envelope>;
    if (typeof env.v !== 'number' || typeof env.c !== 'string' || env.p === undefined) {
      return this.recover(raw, '存档缺字段');
    }
    const expect = hash(JSON.stringify(env.p));
    if (expect !== env.c) {
      return this.recover(raw, '校验和不符（疑似写一半被杀进程）');
    }
    if (env.v === this.opts.version) {
      this.data = { ...(this.opts.defaults as any), ...(env.p as any) };
      this.version = env.v;
      this.updatedAt = Number(env.u || 0);
      this.lastResult = 'ok';
      return this.data;
    }
    if (env.v < this.opts.version && this.opts.migrate) {
      const migrated = this.opts.migrate(env.p, env.v);
      if (migrated) {
        this.data = { ...(this.opts.defaults as any), ...(migrated as any) };
        this.version = this.opts.version;
        this.updatedAt = Number(env.u || 0);
        this.lastResult = 'migrated';
        this.write();
        return this.data;
      }
    }
    return this.recover(raw, `版本 ${env.v} 无法迁移到 ${this.opts.version}`);
  }

  private recover(raw: any, why: string): T {
    this.lastProblem = why;
    this.lastResult = 'corrupt';
    try {
      this.storage.set(this.opts.key + '.corrupt', raw);
    } catch {
      /* 备份失败也要让游戏起来 */
    }
    this.data = { ...(this.opts.defaults as any) } as T;
    this.version = this.opts.version;
    this.updatedAt = 0;
    return this.data;
  }

  /** 合并写入并同步落盘 */
  save(patch: Partial<T>): T {
    this.data = { ...(this.data as any), ...(patch as any) } as T;
    this.write();
    this.dirty = true;
    return this.data;
  }

  replace(next: T): T {
    this.data = { ...(this.opts.defaults as any), ...(next as any) } as T;
    this.write();
    this.dirty = true;
    return this.data;
  }

  private shrinkIfHuge(payload: T): T {
    const limit = this.opts.maxBytes || 256 * 1024;
    if (sizeOf(payload) <= limit) return payload;
    const core: any = {};
    Object.keys(payload as any).forEach((k) => {
      if (sizeOf((payload as any)[k]) < 4096) core[k] = (payload as any)[k];
    });
    this.lastProblem = `存档超限(${sizeOf(payload)}B)，已只保留小字段`;
    return core as T;
  }

  private write(): void {
    const payload = this.shrinkIfHuge(this.data);
    const u = (this.opts.now || Date.now)();
    const env: Envelope = { v: this.version, u, c: hash(JSON.stringify(payload)), p: payload };
    this.storage.set(this.opts.key, env);
    this.updatedAt = u;
  }

  /**
   * 云端兜底：本地没脏、云端更新，才接受云端（避免用老云档覆盖本局进度）。
   * 返回 true 表示采用了云端数据。
   */
  async pullCloud(): Promise<boolean> {
    if (!this.opts.cloud) return false;
    try {
      const remote = await this.opts.cloud.pull();
      if (!remote) return false;
      if (remote.updatedAt <= this.updatedAt) return false;
      if (this.dirty) return false;
      this.data = { ...(this.opts.defaults as any), ...(remote.payload as any) } as T;
      this.updatedAt = remote.updatedAt;
      this.lastResult = 'ok';
      this.write();
      return true;
    } catch {
      return false;
    }
  }

  async pushCloud(): Promise<boolean> {
    if (!this.opts.cloud) return false;
    try {
      const ok = await this.opts.cloud.push(this.data, this.updatedAt);
      if (ok) this.dirty = false;
      return ok;
    } catch {
      return false;
    }
  }

  /** 结算/退出时调一次，别把脏标记带进下一局 */
  async flush(): Promise<boolean> {
    return this.pushCloud();
  }

  reset(): T {
    return this.replace(this.opts.defaults as T);
  }
}
