/**
 * A-04 双源事件 8 条：同一格既有档案、又有目击，另有传闻可采信。
 * 采信档案（dual）与采信传闻（rumor）会在同一局里把不同的史库词条改成不同正文（计划验收）。
 */
import { CELL_SEEDS, resolveSeed, type CellSeed } from './cells.ts';
import type { Cell, PickKind, SourceTag } from './types.ts';

export interface ArchiveEvent {
  id: string;
  cellNo: number;
  title: string;
  /** 采信后改写的史库词条 */
  codexId: string;
  archiveText: string;
  witnessText: string;
  rumorText: string;
  seed: CellSeed;
}

function eventIdFor(no: number): string {
  return `e${String(no).padStart(2, '0')}`;
}

export function buildEvents(seeds: CellSeed[] = CELL_SEEDS): ArchiveEvent[] {
  return seeds
    .filter(
      (s): s is CellSeed & { rumor: NonNullable<CellSeed['rumor']> } =>
        s.rumor !== null,
    )
    .map((s) => ({
      id: eventIdFor(s.no),
      cellNo: s.no,
      title: s.title,
      codexId: s.rumor.codexId,
      archiveText: s.archive,
      witnessText: s.witness,
      rumorText: s.rumor.text,
      seed: s,
    }));
}

export const EVENTS: ArchiveEvent[] = buildEvents();

export function findEvent(
  eventId: string,
  events: ArchiveEvent[] = EVENTS,
): ArchiveEvent {
  const ev = events.find((e) => e.id === eventId);
  if (!ev) throw new Error(`没有事件 ${eventId}`);
  return ev;
}

export function eventForCell(no: number, events: ArchiveEvent[] = EVENTS): ArchiveEvent | null {
  return events.find((e) => e.cellNo === no) ?? null;
}

export interface ResolvedPick {
  kind: Cell['kind'];
  source: SourceTag | null;
  text: string;
}

/** 一次裁断 → 一格的状态与正文 */
export function resolvePick(event: ArchiveEvent, pick: PickKind): ResolvedPick {
  const r = resolveSeed(event.seed, pick, event.id);
  return { kind: r.kind, source: r.source, text: r.text };
}

/** 该次裁断是否需要改写史库正文 */
export function rewritesCodex(pick: PickKind): boolean {
  return pick === 'dual' || pick === 'rumor';
}

/** 采信传闻时该词条应切到哪一版 */
export function codexVersionFor(pick: PickKind): 'canon' | 'rumor' | null {
  if (pick === 'dual') return 'canon';
  if (pick === 'rumor') return 'rumor';
  return null;
}
