import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEAN_THRESHOLD,
  classifyLean,
  isBalanced,
  leanOf,
} from '../core/lean.ts';
import { createBlankCells, fillCell } from '../core/cells.ts';

test('A-03 阈值 0.2：0.19 / 0.20 / 0.21 三侧分明', () => {
  assert.equal(LEAN_THRESHOLD, 0.2);
  assert.equal(classifyLean(0.19), 'balanced');
  assert.equal(classifyLean(0.2), 'balanced', '0.2 恰在界上，算持平');
  assert.equal(classifyLean(0.21), 'praise');

  assert.equal(classifyLean(-0.19), 'balanced');
  assert.equal(classifyLean(-0.21), 'slander');
  assert.equal(classifyLean(0.2000001), 'praise', '越界一位即算偏');
  assert.equal(classifyLean(-0.2000001), 'slander');

  assert.equal(isBalanced(0.2), true);
  assert.equal(isBalanced(0.2001), false);
  assert.equal(isBalanced(-0.2001), false);
});

test('A-03 分母固定为 8 条双源事件，少填几格不能把倾向压到 0', () => {
  let cells = createBlankCells();
  cells = fillCell(cells, 2, 'rumor', 'rumor', '传闻');
  assert.equal(leanOf(cells), -0.125, '只填一格传闻是 −0.125，不是 −1');

  cells = createBlankCells();
  for (const no of [2, 3, 4, 5]) {
    cells = fillCell(cells, no, 'rumor', 'rumor', '传闻');
  }
  assert.equal(leanOf(cells), -0.5);
});

test('A-03 谀与诬同权：一格弃目击独取档案 = 一格采信传闻', () => {
  let a = createBlankCells();
  a = fillCell(a, 4, 'single', 'archive', '档案');
  let b = createBlankCells();
  b = fillCell(b, 4, 'rumor', 'rumor', '传闻');
  assert.equal(leanOf(a), 0.125);
  assert.equal(leanOf(b), -0.125);
});

test('A-03 双源与目击单源都算无偏', () => {
  let cells = createBlankCells();
  for (let no = 1; no <= 12; no += 1) {
    cells = fillCell(cells, no, 'dual', 'archive', '双源');
  }
  assert.equal(leanOf(cells), 0);

  cells = createBlankCells();
  for (let no = 1; no <= 12; no += 1) {
    cells = fillCell(cells, no, 'single', 'witness', '目击');
  }
  assert.equal(leanOf(cells), 0);
});

test('倾向被夹在 [−1,1]', () => {
  let cells = createBlankCells();
  for (let no = 1; no <= 12; no += 1) {
    cells = fillCell(cells, no, 'single', 'archive', '档案');
  }
  assert.equal(leanOf(cells), 1);
});
