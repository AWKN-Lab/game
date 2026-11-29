import test from 'node:test';
import assert from 'node:assert/strict';
import { LONG_SPEC, SHORT_SPEC, layoutSheet, wrapByWidth, type Measure } from '../core/layout.ts';
import { buildPage } from '../core/page.ts';
import { PRESETS, runOfPreset } from '../core/presets.ts';
import type { PageModel } from '../core/page.ts';

/** 测试用的量字器：汉字按字号算，西文按半字算（近似 canvas 的实测行为） */
const measure: Measure = (text, size) =>
  Array.from(text).reduce((acc, ch) => acc + (ch.charCodeAt(0) < 128 ? size * 0.52 : size), 0);

const NO_START = Array.from('，。、；：？！）」』】〉》,.;:?!)]}');
const NO_END = Array.from('（「『【〈《([{');

const pageOf = (id: string): PageModel =>
  buildPage({ cells: runOfPreset(id).cells, name: { name: '沈砚', source: 'input' } });

test('换行按宽度量：每行不超宽（句读悬挂允许多出一个字宽）', () => {
  const lines = wrapByWidth(measure, '承平二十七年九月，镇北将军裴峙受诏出朔北，发兵一万二千。', 17, 170);
  assert.ok(lines.length >= 3);
  for (const line of lines) {
    const w = measure(line, 17);
    assert.ok(
      w <= 170 + 17 || Array.from(line).length === 1,
      `行宽 ${w} 超 170：${line}`,
    );
  }
});

test('禁则：句读不落行首，开引号不留行末', () => {
  const text =
    '城南誓师，旗是新的，鼓破了两面。将军喝了三碗酒才开口；他说「朔北的雪，今年来得早」，众人都没接话。';
  const lines = wrapByWidth(measure, text, 17, 119);
  for (const line of lines) {
    const first = Array.from(line)[0];
    const last = Array.from(line).pop();
    if (first) assert.equal(NO_START.includes(first), false, `行首出现「${first}」：${line}`);
    if (last) assert.equal(NO_END.includes(last), false, `行末出现「${last}」：${line}`);
  }
  assert.ok(lines.length > 2);
});

test('换行会把整段字都留下，不吞字', () => {
  const text = '承平二十七年十一月，王师班师入京，献俘太庙，改元在议。';
  const lines = wrapByWidth(measure, text, 16, 128);
  assert.equal(lines.join(''), text);
});

test('A-07 史书页 750×1334 装得下，不滚动、不溢出', () => {
  for (const preset of PRESETS) {
    const page = pageOf(preset.id);
    const layout = layoutSheet(page, measure, SHORT_SPEC);
    assert.equal(layout.rows.length, 12, `${preset.id} 12 行`);
    assert.equal(layout.bars.length, 4, `${preset.id} 四维`);
    assert.equal(layout.contentBottom, SHORT_SPEC.height - SHORT_SPEC.pad);
    assert.equal(layout.overflow, false, `${preset.id} 短页溢出`);
  }
});

test('A-09 长图 750×2000：底边贴齐、块不越界', () => {
  for (const preset of PRESETS) {
    const page = pageOf(preset.id);
    const layout = layoutSheet(page, measure, LONG_SPEC);
    assert.equal(layout.contentBottom, LONG_SPEC.height - LONG_SPEC.pad, `${preset.id} 底边`);
    assert.equal(layout.overflow, false, `${preset.id} 长图溢出`);

    // 每一行都落在页内，且行与行不叠
    let prevBottom = layout.rows[0] ? layout.rows[0].y : 0;
    for (const row of layout.rows) {
      assert.ok(row.y >= layout.ruleY, `${preset.id} 第 ${row.no} 行压到页眉`);
      assert.ok(row.y + row.h <= layout.barsTitle.y, `${preset.id} 第 ${row.no} 行压到四维`);
      assert.ok(row.y >= prevBottom, `${preset.id} 第 ${row.no} 行与前一行相叠`);
      prevBottom = row.y + row.h;
    }

    assert.ok(layout.seal.x + layout.seal.w <= LONG_SPEC.width - LONG_SPEC.pad + 0.5);
    assert.ok(layout.bars.every((b) => b.fillW <= b.trackW));
    const lastClosing = layout.closingLines.at(-1);
    if (lastClosing) {
      assert.ok(lastClosing.y <= layout.signature.y, `${preset.id} 未尽之言压到落款`);
    }
  }
});

test('长短两页共用同一份几何：短页行距更紧但不是另一套算法', () => {
  const page = pageOf('example');
  const long = layoutSheet(page, measure, LONG_SPEC);
  const short = layoutSheet(page, measure, SHORT_SPEC);
  assert.equal(long.rows.length, short.rows.length);
  assert.equal(long.rows[0]?.title, short.rows[0]?.title);
  assert.ok((short.rows[0]?.h ?? 0) < (long.rows[0]?.h ?? 0));
  assert.equal(long.spec.width, 750);
  assert.equal(short.spec.width, 750);
});

test('长图密度：内容占到 2000 的下半页，不留大片空底', () => {
  const layout = layoutSheet(pageOf('example'), measure, LONG_SPEC);
  const lastRow = layout.rows.at(-1);
  assert.ok(lastRow);
  assert.ok(lastRow.y + lastRow.h > LONG_SPEC.height * 0.5);
});
