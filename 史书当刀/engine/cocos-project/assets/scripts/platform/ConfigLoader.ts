/**
 * 配置加载：远程优先 -> 本地缓存 -> 包内兜底。
 * 目标：改 game_config.json 不改代码生效（P-04 验收）。
 * 不引引擎；引擎侧只调 load() 取 value。
 */

import { StorageApi } from './api';

export type ConfigSource = 'remote' | 'cache' | 'package' | 'fallback';

export interface LoadedConfig<T> {
  value: T;
  source: ConfigSource;
  problems: string[];
  fetchedAt: number;
  version: string;
}

export interface ConfigLoaderOptions<T> {
  key: string;
  /** 远程地址，空则跳过远程 */
  remoteUrl?: string;
  /** 包内兜底（Cocos: resources.load('config/game_config')；h5: 注入静态 JSON） */
  fallback: T;
  /** 远程缓存有效期 */
  ttlMs?: number;
  /** 结构校验，返回问题列表；非空即视为这份配置不可用 */
  validate?: (raw: any) => string[];
  /** 版本号，写进缓存用于判断远端是否换版 */
  version?: string;
  fetchJson?: (url: string) => Promise<any>;
  now?: () => number;
}

const CACHE_SLOT = 'config.cache.';

function isPlainObject(v: any): boolean {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}

export class ConfigLoader<T> {
  private opts: Required<Pick<ConfigLoaderOptions<T>, 'key' | 'ttlMs' | 'version'>> & ConfigLoaderOptions<T>;
  private storage: StorageApi;
  private cached: LoadedConfig<T> | null = null;
  private listeners: Array<(c: LoadedConfig<T>) => void> = [];

  constructor(storage: StorageApi, opts: ConfigLoaderOptions<T>) {
    this.storage = storage;
    this.opts = {
      ttlMs: 10 * 60 * 1000,
      version: 'v0.1',
      ...opts,
    } as any;
  }

  get value(): T {
    return this.cached ? this.cached.value : this.opts.fallback;
  }

  onChange(cb: (c: LoadedConfig<T>) => void): void {
    this.listeners.push(cb);
  }

  private readCache(): { raw: any; version: string; fetchedAt: number } | null {
    const v = this.storage.get(CACHE_SLOT + this.opts.key);
    if (!isPlainObject(v)) return null;
    const rec = v as any;
    if (!isPlainObject(rec.raw)) return null;
    return { raw: rec.raw, version: String(rec.version || ''), fetchedAt: Number(rec.fetchedAt || 0) };
  }

  private writeCache(raw: any, fetchedAt: number): void {
    this.storage.set(CACHE_SLOT + this.opts.key, { raw, version: this.opts.version, fetchedAt });
  }

  private problemsOf(raw: any): string[] {
    const base: string[] = [];
    if (!isPlainObject(raw)) base.push('配置不是对象');
    if (this.opts.validate && base.length === 0) base.push(...(this.opts.validate(raw) || []));
    return base;
  }

  /** 远程拉取；任何异常都收敛成 null，不让它冒到游戏循环 */
  private async fetchRemote(): Promise<{ raw: any } | { error: string }> {
    if (!this.opts.remoteUrl) return { error: 'no-remote-url' };
    const fetchJson = this.opts.fetchJson;
    if (!fetchJson) return { error: 'no-fetch-impl' };
    try {
      const raw = await fetchJson(this.opts.remoteUrl);
      return { raw };
    } catch (e: any) {
      return { error: String((e && e.message) || e) };
    }
  }

  async load(): Promise<LoadedConfig<T>> {
    const now = (this.opts.now || Date.now)();
    const cache = this.readCache();
    const cacheFresh = !!cache && now - cache.fetchedAt < this.opts.ttlMs && cache.version === this.opts.version;

    if (cacheFresh) {
      const problems = this.problemsOf(cache!.raw);
      if (problems.length === 0) {
        this.cached = { value: cache!.raw as T, source: 'cache', problems: [], fetchedAt: cache!.fetchedAt, version: cache!.version };
        this.emit();
        return this.cached;
      }
    }

    const remote = await this.fetchRemote();
    if ('raw' in remote) {
      const problems = this.problemsOf(remote.raw);
      if (problems.length === 0) {
        const fetchedAt = now;
        this.writeCache(remote.raw, fetchedAt);
        this.cached = { value: remote.raw as T, source: 'remote', problems: [], fetchedAt, version: this.opts.version };
        this.emit();
        return this.cached;
      }
      // 远端结构坏了：不回写缓存，继续往下找兜底
      const fallbackProbs = this.problemsOf(this.opts.fallback);
      this.cached = {
        value: fallbackProbs.length === 0 ? this.opts.fallback : this.opts.fallback,
        source: 'fallback',
        problems: problems.concat(fallbackProbs.map((p) => '包内: ' + p)),
        fetchedAt: now,
        version: this.opts.version,
      };
      this.emit();
      return this.cached;
    }

    // 远程失败：旧缓存（即使不是同一版本号）也比包内新，能用就用
    if (cache) {
      const problems = this.problemsOf(cache.raw);
      if (problems.length === 0) {
        this.cached = {
          value: cache.raw as T,
          source: 'cache',
          problems: ['远端不可用：' + remote.error],
          fetchedAt: cache.fetchedAt,
          version: cache.version,
        };
        this.emit();
        return this.cached;
      }
    }

    this.cached = {
      value: this.opts.fallback,
      source: 'package',
      problems: ['远端不可用：' + remote.error],
      fetchedAt: now,
      version: this.opts.version,
    };
    this.emit();
    return this.cached;
  }

  /** 强制重拉，不走 TTL；改 JSON 后热更用 */
  async reload(): Promise<LoadedConfig<T>> {
    this.storage.remove(CACHE_SLOT + this.opts.key);
    return this.load();
  }

  private emit(): void {
    if (!this.cached) return;
    const snapshot = this.cached;
    this.listeners.forEach((cb) => {
      try {
        cb(snapshot);
      } catch {
        /* 监听器异常不影响配置生效 */
      }
    });
  }
}

/** 轻量结构校验：必填键 + 类型，够挡住"少一个大括号"这类事故 */
export function requiredKeysValidator(spec: Record<string, 'object' | 'number' | 'string' | 'array' | 'boolean'>): (raw: any) => string[] {
  return (raw: any): string[] => {
    const problems: string[] = [];
    if (!isPlainObject(raw)) return ['配置不是对象'];
    Object.keys(spec).forEach((k) => {
      const want = spec[k];
      const got = (raw as any)[k];
      const actual = Array.isArray(got) ? 'array' : typeof got;
      if (got === undefined) {
        problems.push(`缺少 ${k}`);
      } else if (actual !== want) {
        problems.push(`${k} 类型应为 ${want}，实为 ${actual}`);
      }
    });
    return problems;
  };
}
