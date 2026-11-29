import test from 'node:test';
import assert from 'node:assert/strict';
import { createTtHost, type TtLike } from '../platform/tt-host.ts';
import { createArchiveShare } from '../platform/share.ts';
import { buildPage } from '../core/page.ts';
import { runOfPreset } from '../core/presets.ts';
import { resolveName } from '../core/name.ts';
import { mulberry32 } from '../core/cards.ts';

type Stub = { tt: TtLike; analytics: Array<[string, Record<string, string | number>]>; files: Array<[string, number]> };

/** 假 tt：不联网，只按脚本回 success / fail，模拟真机的两条岔路 */
function stub(script: { write?: 'ok' | 'fail'; save?: { errMsg?: string; errNo?: number } | 'ok'; share?: string | 'ok' }): Stub {
  const analytics: Stub['analytics'] = [];
  const files: Stub['files'] = [];
  const tt: TtLike = {
    env: { USER_DATA_PATH: 'ttfile://user' },
    getFileSystemManager: () => ({
      writeFile: (o) => {
        if (script.write === 'fail') o.fail?.({ errMsg: 'writeFile:fail' });
        else {
          files.push([o.filePath, (o.data as Uint8Array).byteLength]);
          o.success?.();
        }
      },
    }),
    saveImageToPhotosAlbum: (o) => {
      if (script.save === 'ok') o.success?.();
      else o.fail?.(script.save ?? { errMsg: 'saveImageToPhotosAlbum:fail' });
    },
    shareAppMessage: (o) => {
      if (script.share === 'ok') o.success?.();
      else o.fail?.({ errMsg: script.share ?? 'shareAppMessage:fail' });
    },
    reportAnalytics: (event, props) => analytics.push([event, props]),
  };
  return { tt, analytics, files };
}

const page = buildPage({ cells: runOfPreset('example').cells, name: resolveName('沈砚', mulberry32(11)) });
const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3]);

test('A-13 抖音宿主：先写文件再存相册，成功后三事件都上报', async () => {
  const s = stub({ write: 'ok', save: 'ok', share: 'ok' });
  const host = createTtHost(s.tt, { fileName: 'shuobei-63.75.png' });
  const archive = createArchiveShare(host);

  archive.expose(page);
  const saved = await archive.save(page, png);
  const shared = await archive.share(page, png);

  assert.equal(saved, 'ok');
  assert.equal(shared, 'ok');
  // 文件真的写过一次，落在 USER_DATA_PATH 下，字节数与 PNG 一致
  assert.deepEqual(s.files, [['ttfile://user/shuobei-63.75.png', 7]]);
  assert.deepEqual(
    s.analytics.map(([e]) => e),
    ['archive_exposure', 'archive_save', 'archive_share'],
  );
  assert.equal(s.analytics[1][1].result, 'ok');
  assert.equal(s.analytics[2][1].result, 'ok');
});

test('A-13 抖音宿主：授权被拒记 denied，写盘失败不留假「已保存」', async () => {
  const denied = stub({ write: 'ok', save: { errMsg: 'saveImageToPhotosAlbum:fail auth deny', errNo: 10001 } });
  const host = createTtHost(denied.tt, { fileName: 'a.png' });
  assert.equal(await host.saveImageToAlbum(png), 'denied');

  const broken = stub({ write: 'fail', save: 'ok' });
  const host2 = createTtHost(broken.tt, { fileName: 'b.png' });
  assert.equal(await host2.saveImageToAlbum(png), 'fail');
  assert.equal(broken.files.length, 0, '写盘失败时不该有文件');
});

test('A-13 抖音宿主：分享取消与失败都返回 cancel，不误报成功', async () => {
  const host = createTtHost(stub({ write: 'ok', save: 'ok', share: 'shareAppMessage:fail cancel' }).tt);
  assert.equal(await host.shareAppMessage({ title: 'x', desc: 'y', image: png }), 'cancel');

  const bad = createTtHost(stub({ write: 'ok', save: 'ok', share: 'shareAppMessage:fail system' }).tt);
  assert.equal(await bad.shareAppMessage({ title: 'x', desc: 'y', image: png }), 'cancel');
});


