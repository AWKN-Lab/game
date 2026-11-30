/**
 * L1 → L2 的唯一入口：只认两条事件，别的一概不接。
 *
 *   node_copy  记名点被复制一次（每个节点最多一次，L1 自己保证幂等，这里再挡一次）
 *   run_end    一局结束，带 bossDown
 *
 * 这里不做「差一点也认」的兼容：缺 run_end 就不出史书，缺 runId 就报错，
 * 因为一张史书的所有数字都要能追到某一次具体的跑局，混了局就没法讲「这一局」。
 */
import type { Cell, PickRecord } from '../../archive/core/types';
import { parseRunResult, type RunResult } from '../../archive/core/types';

export type L1EventName = 'node_copy' | 'run_end';

export interface L1NodeCopyEvent {
  type: 'node_copy';
  runId: string;
  /** 取自 L1 的记名点 id，用于去重 */
  nodeId: string;
  at: string;
}

export interface L1RunEndEvent {
  type: 'run_end';
  runId: string;
  bossDown: boolean;
  at: string;
}

export type L1Event = L1NodeCopyEvent | L1RunEndEvent;

export class L1ContractError extends Error {
  readonly code: 'runId' | 'notEnded' | 'unknownEvent' | 'emptyCards';
  constructor(code: L1ContractError['code'], message: string) {
    super(message);
    this.name = 'L1ContractError';
    this.code = code;
  }
}

export interface RunTracker {
  readonly runId: string;
  readonly seed: string;
  readonly startedAt: string;
  /** 喂事件；返回是否被采纳（重复 / 异局事件会被丢掉） */
  push(e: L1Event): boolean;
  /** 现在的记名点数 */
  readonly nodeCopyCount: number;
  readonly ended: boolean;
  /** 结束时才能出史书；没结束抛 L1ContractError('notEnded') */
  finish(cells: Cell[], picks: PickRecord[]): RunResult;
}

export function createRunTracker(opts: { runId: string; seed: string; startedAt: string }): RunTracker {
  const seenNodes = new Set<string>();
  let copies = 0;
  let endedAt: string | null = null;
  let bossDown = false;

  return {
    runId: opts.runId,
    seed: opts.seed,
    startedAt: opts.startedAt,
    get nodeCopyCount() {
      return copies;
    },
    get ended() {
      return endedAt !== null;
    },
    push(e) {
      if (!e || (e.type !== 'node_copy' && e.type !== 'run_end')) {
        throw new L1ContractError('unknownEvent', `不认识的事件：${(e as { type?: string })?.type}`);
      }
      if (e.runId !== opts.runId) return false;
      if (e.type === 'node_copy') {
        if (seenNodes.has(e.nodeId)) return false;
        seenNodes.add(e.nodeId);
        copies += 1;
        return true;
      }
      if (endedAt !== null) return false;
      endedAt = e.at;
      bossDown = e.bossDown;
      return true;
    },
    finish(cells, picks) {
      if (endedAt === null) throw new L1ContractError('notEnded', `第 ${opts.runId} 局尚未 run_end，不出史书`);
      const result: RunResult = {
        runId: opts.runId,
        seed: opts.seed,
        bossDown,
        runEnd: true,
        nodeCopyCount: copies,
        startedAt: opts.startedAt,
        endedAt,
        cells,
        picks,
      };
      // 出口再过一遍严格校验，避免上层塞了半截数据
      return parseRunResult(result);
    },
  };
}

