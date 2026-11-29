import test from 'node:test';
import assert from 'node:assert/strict';
import { auditNodes, toCocosNodes } from '../render/cocos-adapter.ts';
import { SHORT_SPEC, LONG_SPEC, layoutSheet, type Measure } from '../core/layout.ts';
import { buildPage } from '../core/page.ts';
import { runOfPreset, PRESETS } from '../core/presets.ts';
import { createArchiveShare, SHARE_EVENTS, type ShareHost } from '../platform/share.ts';
import type { PageModel } from '../core/page.ts';

const measure: Measure = (text, size) =>
  Array.from(text).reduce((acc, ch) => acc + (ch.charCodeAt(0) < 128 ? size * 0.52 : size), 0);

const pageOf = (id: string): PageModel =>
  buildPage({ cells: runOfPreset(id).cells, name: { name: '沈砚', source: 'input' } });

test('A-12 Cocos 节点：12 行齐全、不出页、坐标与 HTML 版同源', () => {
  for (const preset of PRESETS) {
    const page = pageOf(preset.id);
    const nodes = toCocosNodes(page, measure, SHORT_SPEC);
    assert.deepEqual(auditNodes(nodes, SHORT_SPEC.width, SHORT_SPEC.height), [], `${preset.id} 节点越界`);
    const titles = nodes.filter((n) => /^row\d+-title$/.test(n.name));
    assert.equal(titles.length, 12);

    const layout = layoutSheet(page, measure, SHORT_SPEC);
    const htmlScore = layout.scoreValue.text;
    const cocosScore = nodes.find((n) => n.name === 'score');
    assert.equal(cocosScore?.text, htmlScore, `${preset.id} 证分两版应一致`);

    const cocosTitle = nodes.find((n) => n.name === 'title');
    assert.equal(cocosTitle?.text, page.title);
    assert.equal(cocosTitle?.fontSize, SHORT_SPEC.titleSize);
  }
});

test('A-12 长图与短页都能出节点，长图不出 750×2000', () => {
  const nodes = toCocosNodes(pageOf('example'), measure, LONG_SPEC);
  assert.deepEqual(auditNodes(nodes, LONG_SPEC.width, LONG_SPEC.height), []);
});

test('A-13/14 分享三件事都埋点，授权拒绝也要如实回传', async () => {
  const events: Array<{ event: string; props: Record<string, string | number> }> = [];
  let saved = 0;
  const host: ShareHost = {
    async saveImageToAlbum() {
      saved += 1;
      return saved === 1 ? 'ok' : 'denied';
    },
    async shareAppMessage(payload) {
      assert.ok(payload.title.includes('证'));
      assert.ok(payload.image.byteLength > 0);
      return 'cancel';
    },
    track(event, props) {
      events.push({ event, props });
    },
  };

  const share = createArchiveShare(host);
  const page = pageOf('example');
  const png = new Uint8Array([1, 2, 3]);

  share.expose(page);
  assert.equal(events.length, 1);
  assert.equal(events[0]?.event, SHARE_EVENTS.exposure);
  assert.equal(events[0]?.props.score, 63.75);
  assert.equal(events[0]?.props.tier, 'praise');

  assert.equal(await share.save(page, png), 'ok');
  assert.equal(await share.save(page, png), 'denied');
  assert.equal(events.length, 3);
  assert.equal(events[1]?.props.result, 'ok');
  assert.equal(events[2]?.props.result, 'denied');

  assert.equal(await share.share(page, png), 'cancel');
  assert.equal(events[3]?.event, SHARE_EVENTS.share);
  assert.equal(events[3]?.props.result, 'cancel');
});
