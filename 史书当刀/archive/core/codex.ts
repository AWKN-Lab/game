/**
 * A-11 史库：60 词条双版本。
 * 采信传闻 → 该词条正文永久改成传闻版；采信档案（dual）→ 改回正本。
 * 状态随局存档，第二局仍能看到改写（切片存 localStorage，引擎存本地档）。
 */
import { CODEX_SEEDS, PENDING_SEEDS, type CodexCategory } from './codex-data.ts';

export type CodexState = 'canon' | 'rumor' | 'pending';

export interface CodexEntry {
  id: string;
  title: string;
  category: CodexCategory;
  canon: string | null;
  rumor: string | null;
  state: CodexState;
}

export interface Codex {
  entries: CodexEntry[];
  /** 被改写的次数，用于「第二局能看到变化」的核对 */
  revision: number;
}

export const CODEX_TOTAL = CODEX_SEEDS.length + PENDING_SEEDS.length;
export const CODEX_PENDING_LABEL = '待校勘';

export function createCodex(): Codex {
  const entries: CodexEntry[] = [
    ...CODEX_SEEDS.map<CodexEntry>((s) => ({
      id: s.id,
      title: s.title,
      category: s.category,
      canon: s.canon,
      rumor: s.rumor,
      state: 'canon',
    })),
    ...PENDING_SEEDS.map<CodexEntry>((s) => ({
      id: s.id,
      title: s.title,
      category: s.category,
      canon: null,
      rumor: null,
      state: 'pending',
    })),
  ];
  return { entries, revision: 0 };
}

export function entryById(codex: Codex, id: string): CodexEntry {
  const e = codex.entries.find((x) => x.id === id);
  if (!e) throw new Error(`史库无此词条：${id}`);
  return e;
}

/** 当前正文；待校勘条目无正文 */
export function bodyOf(entry: CodexEntry): string {
  if (entry.state === 'pending') return CODEX_PENDING_LABEL;
  return (entry.state === 'rumor' ? entry.rumor : entry.canon) ?? CODEX_PENDING_LABEL;
}

/** 采信一次裁断后改写该词条（返回新对象，不改原 codex） */
export function applyVersion(codex: Codex, codexId: string, version: 'canon' | 'rumor'): Codex {
  const entry = entryById(codex, codexId);
  if (entry.state === 'pending') return codex;
  if (entry.state === version) return codex;
  return {
    revision: codex.revision + 1,
    entries: codex.entries.map((e) => (e.id === codexId ? { ...e, state: version } : e)),
  };
}

export function pendingCount(codex: Codex): number {
  return codex.entries.filter((e) => e.state === 'pending').length;
}

export function rewrittenCount(codex: Codex): number {
  return codex.entries.filter((e) => e.state === 'rumor').length;
}

export interface CodexSnapshot {
  v: 1;
  revision: number;
  states: Array<{ id: string; state: CodexState }>;
}

export function serialize(codex: Codex): string {
  const snap: CodexSnapshot = {
    v: 1,
    revision: codex.revision,
    states: codex.entries.map((e) => ({ id: e.id, state: e.state })),
  };
  return JSON.stringify(snap);
}

/** 只存状态，正文来自数据表；id 对不上就丢弃，宁可回到正本也不留脏档 */
export function deserialize(json: string | null | undefined): Codex {
  const fresh = createCodex();
  if (!json) return fresh;
  let snap: CodexSnapshot;
  try {
    snap = JSON.parse(json) as CodexSnapshot;
  } catch {
    return fresh;
  }
  if (snap.v !== 1 || !Array.isArray(snap.states)) return fresh;
  const map = new Map(snap.states.map((s) => [s.id, s.state]));
  return {
    revision: typeof snap.revision === 'number' ? snap.revision : 0,
    entries: fresh.entries.map((e) => {
      const st = map.get(e.id);
      if (st === undefined || e.state === 'pending') return e;
      return st === 'rumor' || st === 'canon' ? { ...e, state: st } : e;
    }),
  };
}
