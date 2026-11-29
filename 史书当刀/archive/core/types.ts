/**
 * L2 史书线 · 共享类型与常量
 * 纯 TS，不依赖引擎；node 与浏览器切片共用同一份定义。
 */

/** 记事格四种状态（计划 A-01） */
export type CellKind = 'dual' | 'single' | 'rumor' | 'blank';

/** 来源标记：档案 / 目击 / 传闻 */
export type SourceTag = 'archive' | 'witness' | 'rumor';

/** 一格记事 */
export interface Cell {
  /** 1–12，与战事节点一一对应 */
  no: number;
  /** 节点名，如「前锋中伏」 */
  title: string;
  kind: CellKind;
  /** 空格的 source 为 null */
  source: SourceTag | null;
  /** 录入正文（采信哪一源，就录哪一源的话） */
  text: string;
  /** 若该格由双源事件裁断，记事件 id */
  eventId: string | null;
}

/** 一格的分值：双源 2 / 单源标注 1 / 传闻 0.5 / 空白 0 */
export const CELL_WEIGHT: Record<CellKind, number> = {
  dual: 2,
  single: 1,
  rumor: 0.5,
  blank: 0,
};

export const CELL_LABEL: Record<CellKind, string> = {
  dual: '双源',
  single: '单源标注',
  rumor: '传闻',
  blank: '阙如',
};

/** 计划规定每局 12 格、双源事件 8 条 */
export const CELL_COUNT = 12;
export const EVENT_COUNT = 8;

/**
 * 一格可做的裁断（双源事件与普通格通用）：
 *  - dual        双源并存：档案与目击都录（2 分，无偏）
 *  - archiveOnly 只录档案、弃目击（1 分，记为谀，倾向 +1）
 *  - witness     只录目击（1 分，无偏）
 *  - rumor       采信传闻、弃两源（0.5 分，倾向 −1）
 *  - blank       阙如（0 分）
 * 计划 A-04 所说的「采信档案」，在模型里就是 dual：档案为证，目击随之站住。
 */
export type PickKind = 'dual' | 'archiveOnly' | 'witness' | 'rumor' | 'blank';

export interface PickRecord {
  /** 1–12 格号 */
  cellNo: number;
  /** 双源事件 id；普通格传 null */
  eventId: string | null;
  pick: PickKind;
}

/**
 * 与 L1 的唯一接口。字段缺一个就报错，不自己去战斗层取数（计划 §5）。
 * nodeCopyCount 来自 L1 记名点的 node_copy 事件；runEnd 来自 Boss 结束的 run_end。
 */
export interface RunResult {
  runId: string;
  seed: string;
  bossDown: boolean;
  runEnd: boolean;
  nodeCopyCount: number;
  startedAt: string;
  endedAt: string;
  cells: Cell[];
  picks: PickRecord[];
}

export class RunResultError extends Error {
  readonly missing: string[];
  constructor(missing: string[]) {
    super(`RunResult 缺字段：${missing.join('、')}`);
    this.name = 'RunResultError';
    this.missing = missing;
  }
}

const REQUIRED: Array<keyof RunResult> = [
  'runId',
  'seed',
  'bossDown',
  'runEnd',
  'nodeCopyCount',
  'startedAt',
  'endedAt',
  'cells',
  'picks',
];

/** 严格校验：任何缺字段都抛错，不做默认值兜底。 */
export function parseRunResult(input: unknown): RunResult {
  if (typeof input !== 'object' || input === null) {
    throw new RunResultError(['(整个对象)']);
  }
  const raw = input as Record<string, unknown>;
  const missing = REQUIRED.filter((k) => raw[k] === undefined || raw[k] === null);
  if (missing.length > 0) throw new RunResultError(missing);
  const cells = raw['cells'];
  if (!Array.isArray(cells) || cells.length !== CELL_COUNT) {
    throw new RunResultError([`cells(应 ${CELL_COUNT} 格)`]);
  }
  if (!Array.isArray(raw['picks'])) throw new RunResultError(['picks']);
  return input as RunResult;
}
