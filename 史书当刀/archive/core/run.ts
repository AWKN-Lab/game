/**
 * 与 L1 的接线：只吃 RunResult，把 12 次裁断落成 12 格，并把采信结果写回史库。
 * 不判断胜负、不改数值、不碰广告（计划 §5）。
 */
import { CELL_COUNT, type Cell, type PickRecord, type RunResult } from './types.ts';
import { createBlankCells, findSeed, resolveSeed } from './cells.ts';
import { eventForCell } from './events.ts';
import { applyVersion, type Codex } from './codex.ts';
import { codexVersionFor } from './events.ts';

export function cellsFromPicks(picks: PickRecord[]): Cell[] {
  let cells = createBlankCells();
  for (const p of picks) {
    const seed = findSeed(p.cellNo);
    const r = resolveSeed(seed, p.pick, p.eventId);
    cells = cells.map((c) =>
      c.no === p.cellNo
        ? {
            no: c.no,
            title: c.title,
            kind: r.kind,
            source: r.source,
            text: r.text,
            eventId: p.eventId,
          }
        : c,
    );
  }
  return cells;
}

export function picksFromMap(map: Partial<Record<number, PickRecord['pick']>>): PickRecord[] {
  const picks: PickRecord[] = [];
  for (let no = 1; no <= CELL_COUNT; no += 1) {
    const pick = map[no] ?? 'blank';
    picks.push({ cellNo: no, eventId: eventForCell(no)?.id ?? null, pick });
  }
  return picks;
}

/** 采信结果写回史库：dual → 正本，rumor → 传闻版 */
export function applyPicksToCodex(codex: Codex, picks: PickRecord[]): Codex {
  let next = codex;
  for (const p of picks) {
    const version = codexVersionFor(p.pick);
    if (!version) continue;
    const ev = eventForCell(p.cellNo);
    if (!ev) continue;
    next = applyVersion(next, ev.codexId, version);
  }
  return next;
}

export interface RunMeta {
  runId?: string;
  seed?: string;
  startedAt?: string;
  endedAt?: string;
  bossDown?: boolean;
  runEnd?: boolean;
  nodeCopyCount?: number;
}

/** 造一份合规的 RunResult（切片与测试都用它，不手搓字段） */
export function makeRunResult(picks: PickRecord[], meta: RunMeta = {}): RunResult {
  return {
    runId: meta.runId ?? `run-${meta.seed ?? 'demo'}`,
    seed: meta.seed ?? 'demo',
    bossDown: meta.bossDown ?? true,
    runEnd: meta.runEnd ?? true,
    nodeCopyCount: meta.nodeCopyCount ?? CELL_COUNT,
    startedAt: meta.startedAt ?? '2026-11-29T00:00:00+08:00',
    endedAt: meta.endedAt ?? '2026-11-29T00:08:00+08:00',
    cells: cellsFromPicks(picks),
    picks,
  };
}
