import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SUM,
  TIER_LABEL,
  computeScore,
  decideTier,
  round2,
  sumWeights,
} from '../core/score.ts';
import { leanOf } from '../core/lean.ts';
import { runOfPreset, PRESETS } from '../core/presets.ts';
import { cellsFromPicks } from '../core/run.ts';
import { CELL_WEIGHT } from '../core/types.ts';

const cellsOf = (id: string) => runOfPreset(id).cells;

test('A-02 算例 63.75 可复现：五双源六单源一传闻', () => {
  const cells = cellsOf('example');
  const s = computeScore(cells);
  assert.equal(s.sum, 16.5);
  assert.equal(s.base, 68.75);
  assert.equal(s.rumors, 1);
  assert.equal(s.penalty, 5);
  assert.equal(s.value, 63.75);
  assert.equal(s.floored, false);
  // 公式本体，手算一遍对账
  assert.equal(round2((16.5 / MAX_SUM) * 100 - 5 * 1), 63.75);
});

test('A-02 两个端点：满格 100、空白 0', () => {
  assert.equal(computeScore(cellsOf('avoid')).value, 100);
  assert.equal(computeScore(cellsOf('none')).value, 0);
});

test('A-02 计划里的「证 92」在公式下不可达，最近两点是 91.67 与 93.75', () => {
  const reachable = new Set<number>();
  for (let half = 0; half <= MAX_SUM * 2; half += 1) {
    const sum = half / 2;
    for (let rumors = 0; rumors <= 12; rumors += 1) {
      const base = (sum / MAX_SUM) * 100;
      const raw = base - rumors * 5;
      const value = base >= 80 ? Math.max(raw, 80) : Math.max(raw, 0);
      reachable.add(round2(value));
    }
  }
  assert.equal(reachable.has(92), false, '92 不该出现在可达集合里');
  assert.equal(reachable.has(91.67), true);
  assert.equal(reachable.has(93.75), true);
  // 若按四舍五入取整显示，91.67 正是 92——两说并存，公式不动
  assert.equal(Math.round(91.67), 92);
});

test('A-02 边界：79.17 落颂档，80 落疑档（80 为含界）', () => {
  assert.equal(computeScore(cellsOf('edge79')).value, 79.17);
  assert.equal(decideTier(79.17, 0), 'praise');
  assert.equal(decideTier(80, 0), 'doubt');
  assert.equal(decideTier(79.99, -0.1), 'slander');
  assert.equal(decideTier(59.99, 0), 'single');
  assert.equal(decideTier(60, 0), 'praise');
});

test('A-02 传闻 0 条与 3 条：扣分只在底分 ≥80 时才被护底拦住', () => {
  const noRumor = cellsOf('slant');
  const threeRumor = cellsOf('floor');
  assert.equal(computeScore(noRumor).rumors, 0);
  assert.equal(computeScore(noRumor).value, 91.67);

  const s = computeScore(threeRumor);
  assert.equal(s.rumors, 3);
  assert.equal(s.base, 81.25);
  assert.equal(s.penalty, 15);
  assert.equal(s.value, 80, '护底应把 66.25 托回 80');
  assert.equal(s.floored, true);

  // 底分不足 80 时不护底，实扣
  const low = computeScore(cellsOf('example'));
  assert.equal(low.floored, false);
  assert.equal(low.value, 63.75);
});

test('A-02 一格的分值表与公式一致', () => {
  assert.deepEqual(CELL_WEIGHT, { dual: 2, single: 1, rumor: 0.5, blank: 0 });
  assert.equal(sumWeights([]), 0);
});

test('A-02 「6 条同源被算成 12 分」不会再发生：按来源标记计，不按条数', () => {
  // 12 格都只录目击，Σ 应为 12，不是 24
  const picks = Array.from({ length: 12 }, (_, i) => ({
    cellNo: i + 1,
    eventId: null,
    pick: 'witness' as const,
  }));
  const cells = cellsFromPicks(picks);
  const s = computeScore(cells);
  assert.equal(s.sum, 12);
  assert.equal(s.value, 50);
});

test('A-03 倾向：算例与两条高证路径', () => {
  assert.equal(leanOf(cellsOf('example')), 0.125);
  assert.equal(leanOf(cellsOf('strict')), -0.125);
  assert.equal(leanOf(cellsOf('slant')), 0.25);
  assert.equal(leanOf(cellsOf('none')), 0);
});

test('每一条路径都与 presets 里写死的期望一致', () => {
  for (const preset of PRESETS) {
    const cells = cellsOf(preset.id);
    const s = computeScore(cells);
    assert.equal(s.value, preset.expect.value, `${preset.id} 证分`);
    assert.equal(TIER_LABEL[decideTier(s.value, leanOf(cells))], preset.expect.tier, `${preset.id} 档位`);
    assert.equal(leanOf(cells), preset.expect.lean, `${preset.id} 倾向`);
  }
});

test('A-02 计划要的两个端点：证 92（疑）与证 0（单源），按游戏内整数口径', () => {
  const high = cellsOf('end92');
  const s = computeScore(high);
  assert.equal(s.value, 91.67, '精确值 91.67：一步 2.08 分，跨不过 92');
  assert.equal(Math.round(s.value), 92, '按整数显示即 92');
  assert.equal(TIER_LABEL[decideTier(s.value, leanOf(high))], '疑', '且落在疑档');
  assert.ok(Math.abs(leanOf(high)) <= 0.2, '倾向不出 0.2');

  const zero = cellsOf('none');
  assert.equal(computeScore(zero).value, 0);
  assert.equal(TIER_LABEL[decideTier(0, leanOf(zero))], '单源');
});

