/**
 * 六条可复现的路径，供切片 ?pick= 与单测共用。
 * expect 里的数值不是注释，是断言依据：跑出来不一样就是回归。
 */
import { picksFromMap, makeRunResult } from './run.ts';
import { judge } from './score.ts';
import { leanOf } from './lean.ts';
import type { PickKind, RunResult } from './types.ts';

export interface Preset {
  id: string;
  label: string;
  note: string;
  map: Partial<Record<number, PickKind>>;
  expect: { value: number; tier: string; lean: number };
}

export const PRESETS: Preset[] = [
  {
    id: 'example',
    label: '算例 63.75',
    note: '五双源、六单源、一传闻：算出 63.75 · 颂，(Σ/24)×100－5×1',
    map: { 1: 'dual', 7: 'dual', 8: 'dual', 11: 'dual', 12: 'dual', 2: 'witness', 3: 'witness', 5: 'witness', 9: 'witness', 4: 'archiveOnly', 10: 'archiveOnly', 6: 'rumor' },
    expect: { value: 63.75, tier: '颂', lean: 0.125 },
  },
  {
    id: 'strict',
    label: '高证·疑 88.75',
    note: '十一双源、一传闻：扣 5 分后仍在疑档，倾向 －0.125 未越 0.2',
    map: { 1: 'dual', 2: 'dual', 3: 'dual', 4: 'dual', 5: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'dual', 11: 'dual', 12: 'dual', 6: 'rumor' },
    expect: { value: 88.75, tier: '疑', lean: -0.125 },
  },
  {
    id: 'slant',
    label: '疑·偏 91.67',
    note: '十双源、两格弃目击只录档案：倾向 0.25 越界，证分仍在疑档',
    map: { 1: 'dual', 2: 'dual', 3: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 11: 'dual', 12: 'dual', 4: 'archiveOnly', 10: 'archiveOnly' },
    expect: { value: 91.67, tier: '疑·偏', lean: 0.25 },
  },
  {
    id: 'avoid',
    label: '十二双源 100',
    note: '全避传闻，证 100 · 疑，倾向 0',
    map: { 1: 'dual', 2: 'dual', 3: 'dual', 4: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'dual', 11: 'dual', 12: 'dual' },
    expect: { value: 100, tier: '疑', lean: 0 },
  },
  {
    id: 'floor',
    label: '护底 80',
    note: '九双源、三传闻：底分 81.25 扣 15 应到 66.25，护底托回 80，落在疑·偏',
    map: { 1: 'dual', 2: 'dual', 3: 'dual', 5: 'dual', 7: 'dual', 8: 'dual', 10: 'dual', 11: 'dual', 12: 'dual', 4: 'rumor', 6: 'rumor', 9: 'rumor' },
    expect: { value: 80, tier: '疑·偏', lean: -0.375 },
  },
  {
    id: 'edge79',
    label: '边界 79.17',
    note: '九双源、一单源、两阙如：差 0.83 分落不进疑档，判颂',
    map: { 1: 'dual', 2: 'dual', 3: 'dual', 4: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'witness', 11: 'blank', 12: 'blank' },
    expect: { value: 79.17, tier: '颂', lean: 0 },
  },
  {
    id: 'rumor',
    label: '全采传闻 0',
    note: '八条传闻全采、四格阙如：证 0 · 单源，倾向 －1',
    map: { 2: 'rumor', 3: 'rumor', 4: 'rumor', 5: 'rumor', 6: 'rumor', 8: 'rumor', 9: 'rumor', 10: 'rumor' },
    expect: { value: 0, tier: '单源', lean: -1 },
  },
  {
    id: 'end92',
    label: '端点 92（取整）· 疑',
    note: '十双源、两目击单源：证 91.67，游戏内按整数显示即 92，倾向 0 落疑档',
    map: { 1: 'dual', 2: 'dual', 4: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'dual', 11: 'dual', 12: 'dual', 3: 'witness', 5: 'witness' },
    expect: { value: 91.67, tier: '疑', lean: 0 },
  },
  {
    id: 'none',
    label: '十二阙如 0',
    note: '一格未录：证 0 · 单源',
    map: {},
    expect: { value: 0, tier: '单源', lean: 0 },
  },
];

export function getPreset(id: string): Preset {
  const p = PRESETS.find((x) => x.id === id);
  if (!p) throw new Error(`没有路径 ${id}`);
  return p;
}

export function runOfPreset(id: string, seed = 'demo'): RunResult {
  const preset = getPreset(id);
  return makeRunResult(picksFromMap(preset.map), { seed, runId: `run-${id}` });
}

export function judgePreset(id: string): ReturnType<typeof judge> {
  const run = runOfPreset(id);
  return judge(run.cells, leanOf(run.cells));
}
