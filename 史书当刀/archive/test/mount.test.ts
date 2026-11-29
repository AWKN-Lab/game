import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPage } from '../core/page.ts';
import { runOfPreset } from '../core/presets.ts';
import { resolveName } from '../core/name.ts';
import { LONG_SPEC } from '../core/layout.ts';
import { toCocosNodes } from '../render/cocos-adapter.ts';
import { toCocosNodePlan, baselineOf } from '../render/cocos-mount.ts';
import { FONT_METRICS } from '../render/theme.ts';
import { mulberry32 } from '../core/cards.ts';

const measure = (s: string, fs: number) => s.length * fs;

function planOf(id: string) {
  const page = buildPage({ cells: runOfPreset(id).cells, name: resolveName('沈砚', mulberry32(11)) });
  return { page, plan: toCocosNodePlan(toCocosNodes(page, measure, LONG_SPEC, { footnote: true })) };
}

test('A-12 引擎节点 plan：右对齐的 meta 落在右缘，框由 ascent 推出基线', () => {
  const { plan } = planOf('example');
  const meta = plan.find((p) => p.name === 'row1-meta')!;
  assert.equal(meta.kind, 'Label');
  assert.equal(meta.label!.horizontalAlign, 'RIGHT');
  assert.deepEqual(meta.anchor, { x: 0.5, y: 0.5 });
  // 右对齐节点的中心 = 右缘 - 半宽，右缘 = 页宽 - 内边距
  assert.ok(Math.abs(meta.position.x + meta.size.width / 2 - (LONG_SPEC.width - LONG_SPEC.pad)) < 0.5);
  // Label 只有 TOP 对齐可用，基线靠框摆：框顶 − ascent = 规格给的基线
  assert.equal(meta.label!.verticalAlign, 'TOP');
  assert.ok(Math.abs(meta.label!.ascentPx - meta.label!.fontSize * FONT_METRICS.ascentRatio) < 1e-9);
  assert.ok(Math.abs(meta.size.height - meta.label!.lineHeight) < 1e-9);
});

test('A-12 引擎节点 plan：每个 Label 反推出的基线都回到规格坐标', () => {
  const { plan } = planOf('example');
  const labels = plan.filter((p) => p.kind === 'Label');
  assert.ok(labels.length > 40);
  for (const p of labels) {
    const specY = baselineOf(p)!;
    const top = p.position.y + p.size.height * (1 - p.anchor.y);
    assert.ok(Math.abs(top - p.label!.ascentPx - specY) < 1e-9, `${p.name} 基线不闭合`);
    // ascent 必须小于行高，否则字会顶出框
    assert.ok(p.label!.ascentPx < p.label!.lineHeight, `${p.name} ascent 大于行高`);
  }
});

test('A-12 引擎节点 plan：Graphics 锚点左下，节点位置即矩形下边', () => {
  const { plan } = planOf('example');
  const rule = plan.find((p) => p.name === 'rule-rows')!;
  assert.equal(rule.kind, 'Graphics');
  assert.deepEqual(rule.anchor, { x: 0, y: 0 });
  assert.ok(rule.graphics!.strokeWidth === 0);
  assert.equal(rule.size.height, 1);
});

test('A-12 引擎节点 plan：每个节点框都在页内，Label 框不越界', () => {
  for (const id of ['example', 'floor', 'none']) {
    const { plan } = planOf(id);
    for (const p of plan) {
      const left = p.position.x - p.size.width * p.anchor.x;
      assert.ok(left >= -0.5, `${id} ${p.name} 左越界 ${left}`);
      assert.ok(left + p.size.width <= LONG_SPEC.width + 0.5, `${id} ${p.name} 右越界`);
      assert.ok(p.position.y >= -0.5 && p.position.y + p.size.height * (1 - p.anchor.y) <= LONG_SPEC.height + 0.5, `${id} ${p.name} 上下越界`);
    }
  }
});


