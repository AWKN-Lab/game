import test from 'node:test';
import assert from 'node:assert/strict';
import { cellsFromPicks, makeRunResult, applyPicksToCodex, picksFromMap } from '../core/run.ts';
import { parseRunResult, RunResultError } from '../core/types.ts';
import { createCodex, bodyOf, entryById } from '../core/codex.ts';
import { PRESETS, runOfPreset } from '../core/presets.ts';

test('RunResult 缺一个字段就报错，不兜底', () => {
  const good = runOfPreset('example');
  assert.doesNotThrow(() => parseRunResult(good));

  const missing = { ...good } as Record<string, unknown>;
  delete missing.nodeCopyCount;
  assert.throws(
    () => parseRunResult(missing),
    (err: unknown) => err instanceof RunResultError && err.missing.includes('nodeCopyCount'),
  );

  const short = { ...good, cells: good.cells.slice(0, 6) };
  assert.throws(() => parseRunResult(short), /cells/);

  assert.throws(() => parseRunResult(null), RunResultError);
});

test('cellsFromPicks：12 次裁断落成 12 格，未指定的走阙如', () => {
  const picks = picksFromMap({ 1: 'dual', 2: 'rumor' });
  assert.equal(picks.length, 12);
  const cells = cellsFromPicks(picks);
  assert.equal(cells.length, 12);
  assert.equal(cells[0]?.kind, 'dual');
  assert.equal(cells[1]?.kind, 'rumor');
  assert.equal(cells[11]?.kind, 'blank');
  assert.equal(cells[1]?.eventId, 'e02');
  assert.equal(cells[0]?.eventId, null);
});

test('采信传闻写回史库；同一局里改成档案又改回来', () => {
  const base = createCodex();
  const picks = picksFromMap({ 2: 'rumor' });
  const c1 = applyPicksToCodex(base, picks);
  assert.equal(bodyOf(entryById(c1, 'hanlie')), entryById(base, 'hanlie').rumor);
  assert.equal(c1.revision, 1);

  const c2 = applyPicksToCodex(c1, picksFromMap({ 2: 'dual' }));
  assert.equal(bodyOf(entryById(c2, 'hanlie')), entryById(base, 'hanlie').canon);
  assert.equal(c2.revision, 2);
});

test('8 条双源事件都能采信；4 条无传闻的格采信会报错', () => {
  for (const no of [2, 3, 4, 5, 6, 8, 9, 10]) {
    assert.doesNotThrow(() => cellsFromPicks(picksFromMap({ [no]: 'rumor' })));
  }
  for (const no of [1, 7, 11, 12]) {
    assert.throws(() => cellsFromPicks(picksFromMap({ [no]: 'rumor' })), /没有可采信的传闻/);
  }
});

test('每条路径的 RunResult 都合规、可复现', () => {
  for (const preset of PRESETS) {
    const a = runOfPreset(preset.id);
    const b = runOfPreset(preset.id);
    assert.doesNotThrow(() => parseRunResult(a), `${preset.id} 应合规`);
    assert.deepEqual(a.cells, b.cells, `${preset.id} 应可复现`);
    assert.equal(a.cells.length, 12);
  }
});

test('makeRunResult 的元信息可覆盖，默认值不撒谎', () => {
  const run = makeRunResult(picksFromMap({}), { seed: 's1', runId: 'r1', nodeCopyCount: 9 });
  assert.equal(run.runId, 'r1');
  assert.equal(run.seed, 's1');
  assert.equal(run.nodeCopyCount, 9);
  assert.equal(run.bossDown, true);
  assert.equal(run.runEnd, true);
  assert.equal(run.cells.every((c) => c.kind === 'blank'), true);
});
