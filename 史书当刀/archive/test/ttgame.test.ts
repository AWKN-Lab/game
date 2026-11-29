import test from 'node:test';
import assert from 'node:assert/strict';
import { createTtCanvasHost } from '../platform/tt-host.ts';
import { bootGame } from '../platform/tgame.ts';

/** 假画布：只认 toTempFilePathSync，够小游戏那条路用 */
function fakeCanvas(opts: { temp?: string | null; throws?: boolean } = {}) {
  const calls: string[] = [];
  const canvas = {
    width: 750,
    height: 2000,
    getContext: () => ({
      font: '',
      fillStyle: '',
      strokeStyle: '',
      globalAlpha: 1,
      lineWidth: 1,
      textAlign: 'left',
      textBaseline: 'alphabetic',
      measureText: (s: string) => ({ width: s.length * 10 }),
      fillText: () => calls.push('fillText'),
      fillRect: () => calls.push('fillRect'),
      strokeRect: () => calls.push('strokeRect'),
      beginPath: () => {},
      moveTo: () => {},
      lineTo: () => {},
      stroke: () => {},
      arc: () => {},
      fill: () => {},
      save: () => {},
      restore: () => {},
    }),
    toTempFilePathSync: () => {
      if (opts.throws) throw new Error('no canvas');
      return opts.temp === undefined ? 'ttfile://user/t.png' : (opts.temp as string);
    },
  };
  return { canvas, calls };
}

function fakeTt(over: Record<string, unknown> = {}) {
  const seen: string[] = [];
  const tt = {
    createCanvas: () => fakeCanvas().canvas,
    loadFont: () => 'ShuobeiKai',
    saveImageToPhotosAlbum: (o: { success?: () => void }) => {
      seen.push('save');
      o.success?.();
    },
    shareAppMessage: (o: { success?: () => void }) => {
      seen.push('share');
      o.success?.();
    },
    reportAnalytics: (n: string) => seen.push(n),
    ...over,
  };
  return { tt, seen };
}

test('小游戏画布宿主：存相册走 toTempFilePathSync，不写用户目录', async () => {
  const { tt, seen } = fakeTt();
  const { canvas } = fakeCanvas();
  const host = createTtCanvasHost(tt as never, canvas as never);
  assert.equal(await host.saveImageToAlbum(new Uint8Array()), 'ok');
  assert.deepEqual(seen, ['save']);
  assert.equal(canvas.width, 750);
});

test('小游戏画布宿主：拿不到临时图就 fail，不拿旧图冒充', async () => {
  const { tt } = fakeTt();
  const { canvas } = fakeCanvas({ temp: null });
  const host = createTtCanvasHost(tt as never, canvas as never);
  assert.equal(await host.saveImageToAlbum(new Uint8Array()), 'fail');
});

test('小游戏画布宿主：授权拒绝与分享取消要分得开', async () => {
  const tt: Record<string, unknown> = {
    saveImageToPhotosAlbum: (o: { fail: (e: unknown) => void }) => o.fail({ errMsg: 'auth deny' }),
    shareAppMessage: (o: { fail: (e: unknown) => void }) => o.fail({ errMsg: 'cancel' }),
    reportAnalytics: () => {},
  };
  const { canvas } = fakeCanvas();
  const host = createTtCanvasHost(tt as never, canvas as never);
  assert.equal(await host.saveImageToAlbum(new Uint8Array()), 'denied');
  const share = await host.shareAppMessage({ title: 't', desc: 'd', image: new Uint8Array() });
  assert.equal(share, 'cancel');
});

test('小游戏启动：一屏一页，字体 family 传进绘制层，存图分享各一次', async () => {
  const { tt, seen } = fakeTt();
  const r = await bootGame(tt as never, { presetId: 'example', name: '沈砚' });
  assert.equal(r.canvas.width, 750);
  assert.equal(r.canvas.height, 2000);
  assert.equal(r.family, 'ShuobeiKai');
  assert.equal(r.page.score.value, 63.75);
  assert.equal(r.page.tierLabel, '颂');
  assert.equal(r.saveState, 'ok');
  assert.equal(r.shareState, 'ok');
  assert.ok(seen.includes('archive_exposure'));
  assert.ok(seen.includes('archive_save'));
  assert.ok(seen.includes('archive_share'));
});

test('小游戏启动：不自动存图时也能之后手动补', async () => {
  const { tt } = fakeTt();
  const r = await bootGame(tt as never, { presetId: 'none', autoSave: false, autoShare: false });
  assert.equal(r.saveState, 'skipped');
  assert.equal(r.shareState, 'skipped');
  assert.equal(await r.saveNow(), 'ok');
  assert.equal(await r.shareNow(), 'ok');
});
