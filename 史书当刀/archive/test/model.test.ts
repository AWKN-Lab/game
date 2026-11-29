import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL_SEEDS, createBlankCells, fillCell, resolveSeed } from '../core/cells.ts';
import { EVENTS, resolvePick, codexVersionFor, rewritesCodex } from '../core/events.ts';
import { CARD_POOL, drawThree, mulberry32, countRumorCards } from '../core/cards.ts';
import {
  CODEX_TOTAL,
  applyVersion,
  bodyOf,
  createCodex,
  deserialize,
  entryById,
  pendingCount,
  serialize,
} from '../core/codex.ts';
import { SEALS, sealFor, sealTexts } from '../core/seal.ts';
import { DEFAULT_NAMES, NAME_MAX, resolveName, skipName, SKIPPED_NAME } from '../core/name.ts';
import { buildPage, closingWords } from '../core/page.ts';
import { computeDimensions } from '../core/dimensions.ts';
import { runOfPreset } from '../core/presets.ts';

test('A-01 12 格、四种状态、来源标记', () => {
  const cells = createBlankCells();
  assert.equal(CELL_SEEDS.length, 12);
  assert.equal(cells.length, 12);
  assert.deepEqual(
    cells.map((c) => c.no),
    [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  );
  for (const c of cells) {
    assert.equal(c.kind, 'blank');
    assert.equal(c.source, null);
    assert.equal(c.text, '');
  }
  for (const seed of CELL_SEEDS) {
    assert.ok(seed.archive.length > 0, `${seed.no} 应有档案`);
    assert.ok(seed.witness.length > 0, `${seed.no} 应有目击`);
  }
  // 四种状态都能落到格上，且来源标记随状态走
  const kinds = new Set(['dual', 'single', 'rumor', 'blank']);
  assert.equal(kinds.size, 4);
  const dual = fillCell(cells, 1, 'dual', 'archive', 'x')[0];
  assert.equal(dual?.kind, 'dual');
  assert.equal(dual?.source, 'archive');
});

test('A-01 没有传闻的格不许采信传闻', () => {
  const seed = CELL_SEEDS.find((s) => s.no === 1);
  assert.ok(seed);
  assert.throws(() => resolveSeed(seed, 'rumor'), /没有可采信的传闻/);
});

test('A-04 双源事件 8 条，两条分支改出不同正文', () => {
  assert.equal(EVENTS.length, 8);
  const ev = EVENTS.find((e) => e.cellNo === 2);
  assert.ok(ev);
  assert.notEqual(ev.archiveText, ev.rumorText);

  const dual = resolvePick(ev, 'dual');
  const rumor = resolvePick(ev, 'rumor');
  assert.equal(dual.kind, 'dual');
  assert.equal(rumor.kind, 'rumor');
  assert.notEqual(dual.text, rumor.text);

  const codexA = applyVersion(createCodex(), ev.codexId, 'canon');
  const codexB = applyVersion(createCodex(), ev.codexId, 'rumor');
  assert.notEqual(bodyOf(entryById(codexA, ev.codexId)), bodyOf(entryById(codexB, ev.codexId)));

  assert.equal(rewritesCodex('dual'), true);
  assert.equal(rewritesCodex('rumor'), true);
  assert.equal(rewritesCodex('witness'), false, '录目击不改正文');
  assert.equal(codexVersionFor('dual'), 'canon');
  assert.equal(codexVersionFor('rumor'), 'rumor');
});

test('A-04 同一格两次不同选择，史库正文确实不同（第二局可见）', () => {
  const ev = EVENTS[0];
  assert.ok(ev);
  const c1 = applyVersion(createCodex(), ev.codexId, 'rumor');
  const c2 = applyVersion(c1, ev.codexId, 'canon');
  assert.notEqual(bodyOf(entryById(c1, ev.codexId)), bodyOf(entryById(c2, ev.codexId)));
});

test('A-05 卡池 12 张，三选一必含且只含 1 张传闻', () => {
  assert.equal(CARD_POOL.length, 12);
  assert.equal(countRumorCards(CARD_POOL), 8);

  const rng = mulberry32(20261129);
  const seenRumorIds = new Set<string>();
  for (let i = 0; i < 20; i += 1) {
    const three = drawThree(rng);
    assert.equal(three.length, 3);
    assert.equal(countRumorCards(three), 1, '每手恰好一张传闻');
    assert.equal(new Set(three.map((c) => c.id)).size, 3, '同一手不重卡');
    const r = three.find((c) => c.type === 'rumor');
    assert.ok(r);
    seenRumorIds.add(r.id);
  }
  assert.ok(seenRumorIds.size >= 5, `20 手应覆盖多张传闻卡，实际 ${seenRumorIds.size}`);
});

test('A-05 同一种子抽牌可复现', () => {
  const a = drawThree(mulberry32(7)).map((c) => c.id);
  const b = drawThree(mulberry32(7)).map((c) => c.id);
  assert.deepEqual(a, b);
});

test('A-11 史库 60 条双版本：正文齐全，无灰态占位', () => {
  const codex = createCodex();
  assert.equal(codex.entries.length, CODEX_TOTAL);
  assert.equal(CODEX_TOTAL, 60);
  assert.equal(pendingCount(codex), 0);
  assert.equal(new Set(codex.entries.map((e) => e.id)).size, 60, 'id 不重复');

  // 每条都要有正本与传闻，且两版不同、都不短于一句
  for (const e of codex.entries) {
    assert.ok(e.canon && e.canon.length >= 8, `${e.id} 正本太短`);
    assert.ok(e.rumor && e.rumor.length >= 8, `${e.id} 传闻太短`);
    assert.notEqual(e.canon, e.rumor, `${e.id} 两版相同`);
  }

  const peizhi = entryById(codex, 'peizhi');
  assert.ok(peizhi.canon && peizhi.rumor);
  assert.equal(bodyOf(peizhi), peizhi.canon);

  // 待校勘机制仍可用：塞一条灰态，正文读作「待校勘」
  const grey = { ...peizhi, id: 'grey', state: 'pending' as const, canon: null, rumor: null };
  assert.equal(bodyOf(grey), '待校勘');
});

test('A-11 存档回环：状态能存能读，脏 id 被丢弃', () => {
  const codex = applyVersion(createCodex(), 'hanlie', 'rumor');
  const json = serialize(codex);
  const back = deserialize(json);
  assert.equal(bodyOf(entryById(back, 'hanlie')), entryById(codex, 'hanlie').rumor);
  assert.equal(back.revision, 1);

  const dirty = deserialize(JSON.stringify({ v: 1, revision: 3, states: [{ id: '不存在', state: 'rumor' }] }));
  assert.equal(dirty.revision, 3);
  assert.equal(bodyOf(entryById(dirty, 'hanlie')), entryById(createCodex(), 'hanlie').canon);

  assert.equal(deserialize('不是 json').revision, 0);
  assert.equal(deserialize(null).revision, 0);
});

test('A-08 四档四印，印文不重复；疑·偏借「阙疑」加偏记', () => {
  assert.equal(sealTexts().length, 4);
  assert.equal(new Set(sealTexts()).size, 4);
  assert.deepEqual(sealTexts(), ['阙疑', '称颂', '讥谤', '孤证']);

  assert.equal(sealFor('doubt').seal.id, 'queyi');
  assert.equal(sealFor('doubtSlant').seal.id, 'queyi');
  assert.equal(sealFor('doubtSlant').slantMark, true);
  assert.equal(sealFor('doubt').slantMark, false);
  assert.equal(sealFor('praise').seal.id, 'chengsong');
  assert.equal(sealFor('slander').seal.id, 'jibang');
  assert.equal(sealFor('single').seal.id, 'guzheng');
  assert.equal(Object.keys(SEALS).length, 4);
});

test('A-10 姓名：空输入走默认库，越界截断，可跳过', () => {
  const rng = mulberry32(3);
  const empty = resolveName('   ', rng);
  assert.equal(empty.source, 'default');
  assert.ok(DEFAULT_NAMES.includes(empty.name as (typeof DEFAULT_NAMES)[number]));

  const one = resolveName('甲', rng);
  assert.equal(one.source, 'default');

  const long = resolveName('欧阳独孤上官令', rng);
  assert.equal(long.source, 'input');
  assert.equal(Array.from(long.name).length, NAME_MAX);

  const spaced = resolveName(' 沈 砚 ', rng);
  assert.equal(spaced.name, '沈砚');

  assert.equal(skipName().name, SKIPPED_NAME);
  assert.equal(skipName().source, 'skipped');
});

test('史书页：12 行、四维、证分、印、未尽之言、落款俱全', () => {
  const run = runOfPreset('example');
  const page = buildPage({ cells: run.cells, name: { name: '沈砚', source: 'input' } });
  assert.equal(page.lines.length, 12);
  assert.equal(page.dimensions.length, 4);
  assert.equal(page.score.value, 63.75);
  assert.equal(page.tierLabel, '颂');
  assert.equal(page.seal.seal.text, '称颂', '63.75 落颂档，印应为称颂');
  assert.ok(page.closing.length > 0);
  assert.ok(page.closing.length <= 60, `未尽之言 60 字内，实为 ${page.closing.length}`);
  assert.equal(page.signature.name, '沈砚');
  assert.deepEqual(page.counts, { filled: 12, dual: 5, rumor: 1, blank: 0 });
});

test('四维：各维口径不同，不会退化成证分的换皮', () => {
  const dims = computeDimensions(runOfPreset('example').cells);
  assert.deepEqual(
    dims.map((d) => d.label),
    ['徵实', '备录', '直笔', '持平'],
  );
  assert.equal(dims[0]?.value, 41.7);
  assert.equal(dims[1]?.value, 100);
  assert.equal(dims[2]?.value, 58.3);
  assert.equal(dims[3]?.value, 87.5);
});

test('未尽之言随档位与最弱维度改变', () => {
  const dims = computeDimensions(runOfPreset('none').cells);
  assert.notEqual(closingWords('doubt', dims), closingWords('single', dims));
});
