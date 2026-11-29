import test from 'node:test';
import assert from 'node:assert/strict';
import { createRunTracker, L1ContractError } from '../platform/l1.ts';
import { runOfPreset } from '../core/presets.ts';
import { picksFromMap } from '../core/run.ts';

const t0 = '2026-11-29T10:00:00+08:00';
const t1 = '2026-11-29T10:41:00+08:00';

function tracker(runId = 'r-1') {
  return createRunTracker({ runId, seed: 'seed-a', startedAt: t0 });
}

test('L1 记名点：同节点重复复制只算一次，断了局的事件不进账', () => {
  const tr = tracker();
  const ok = tr.push({ type: 'node_copy', runId: 'r-1', nodeId: 'n-7', at: t0 });
  const dup = tr.push({ type: 'node_copy', runId: 'r-1', nodeId: 'n-7', at: t0 });
  const other = tr.push({ type: 'node_copy', runId: 'r-2', nodeId: 'n-8', at: t0 });
  tr.push({ type: 'node_copy', runId: 'r-1', nodeId: 'n-9', at: t0 });
  assert.equal(ok, true);
  assert.equal(dup, false);
  assert.equal(other, false);
  assert.equal(tr.nodeCopyCount, 2);
});

test('L1 未 run_end 不出史书，且报的错能认出来', () => {
  const tr = tracker();
  assert.equal(tr.ended, false);
  assert.throws(() => tr.finish(runOfPreset('example').cells, []), (e: unknown) => {
    assert.ok(e instanceof L1ContractError);
    assert.equal((e as L1ContractError).code, 'notEnded');
    return true;
  });
});

test('L1 契约：缺字段在出口被严格校验挡下，齐了才能成 RunResult', () => {
  const tr = tracker();
  tr.push({ type: 'node_copy', runId: 'r-1', nodeId: 'n-3', at: t0 });
  tr.push({ type: 'run_end', runId: 'r-1', bossDown: true, at: t1 });
  const cells = runOfPreset('example').cells;
  const picks = picksFromMap({ 4: 'rumor' });
  const r = tr.finish(cells, picks);
  assert.equal(r.runEnd, true);
  assert.equal(r.bossDown, true);
  assert.equal(r.nodeCopyCount, 1);
  assert.equal(r.endedAt, t1);
  assert.equal(r.cells.length, 12);
  assert.equal(r.picks.length, picks.length);
});

test('L1 契约：run_end 只认一次，后来的不改结局', () => {
  const tr = tracker();
  tr.push({ type: 'run_end', runId: 'r-1', bossDown: false, at: t0 });
  const second = tr.push({ type: 'run_end', runId: 'r-1', bossDown: true, at: t1 });
  assert.equal(second, false);
  const r = tr.finish(runOfPreset('none').cells, []);
  assert.equal(r.bossDown, false);
  assert.equal(r.endedAt, t0);
});
