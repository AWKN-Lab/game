// D2 存档互斥回归：同剧本跨标签页写锁——他签持锁时拒绝写入（禁止静默覆盖），
// 过期锁可接管，显式 force 接管生效，释放后他签可获取
import fs from 'node:fs';
import vm from 'node:vm';
import test from 'node:test';
import assert from 'node:assert';

const root = new URL('..', import.meta.url).pathname;

function makeStore(entries) {
  const m = new Map(entries);
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clone: () => makeStore(m),
  };
}

function makeDataStore(overrides = {}) {
  const sandbox = {
    console: { warn() {}, log() {} },
    localStorage: makeStore(),
    sessionStorage: makeStore(),
    Date, Math, JSON, Object, Array, String, Number, Boolean, RegExp, Error,
    ...overrides,
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  const src = fs.readFileSync(root + 'data-store.js', 'utf8');
  vm.runInContext(src, sandbox, { filename: 'data-store.js' });
  return sandbox;
}

// 模拟另一标签页写入新鲜锁
function foreignLock(ds, scriptId, ageMs = 0) {
  ds.localStorage.setItem('st_lock_' + scriptId, JSON.stringify({ tabId: 'tab_other', ts: Date.now() - ageMs }));
}

test('D2-1 无锁时获取成功，本签保存正常写入', () => {
  const ds = makeDataStore();
  const res = ds.DataStore.acquireScriptLock('script_a');
  assert.strictEqual(res.acquired, true);
  assert.strictEqual(res.takeover, false);
  assert.strictEqual(ds.DataStore.holdsScriptLock('script_a'), true);
  ds.DataStore.saveProgress({ scriptId: 'script_a', dialogIndex: 3 });
  assert.strictEqual(ds.DataStore.loadProgress('script_a').dialogIndex, 3);
});

test('D2-2 他签持新鲜锁：acquire 拒绝，saveProgress 被阻止且不覆盖旧存档', () => {
  const ds = makeDataStore();
  ds.DataStore.saveProgress({ scriptId: 'script_b', dialogIndex: 7 }); // 旧存档（新进度）
  foreignLock(ds, 'script_b'); // 他签抢锁
  const res = ds.DataStore.acquireScriptLock('script_b');
  assert.strictEqual(res.acquired, false);
  assert.strictEqual(res.holderTabId, 'tab_other');
  let blockedEvents = 0;
  ds.DataStore.onSaveBlocked = () => { blockedEvents++; };
  ds.DataStore.saveProgress({ scriptId: 'script_b', dialogIndex: 1 }); // 旧标签后台 flush 旧快照
  assert.strictEqual(ds.DataStore.loadProgress('script_b').dialogIndex, 7, '他签持锁期间不得静默覆盖');
  assert.strictEqual(ds.DataStore._blockedSaves, 1);
  assert.strictEqual(blockedEvents, 1, '阻止事件应回调 onSaveBlocked');
});

test('D2-3 他签锁过期（超 TTL）：可接管，takeover=true，保存恢复', () => {
  const ds = makeDataStore();
  foreignLock(ds, 'script_c', 99999); // 远超 8s TTL
  const res = ds.DataStore.acquireScriptLock('script_c');
  assert.strictEqual(res.acquired, true);
  assert.strictEqual(res.takeover, true);
  ds.DataStore.saveProgress({ scriptId: 'script_c', dialogIndex: 5 });
  assert.strictEqual(ds.DataStore.loadProgress('script_c').dialogIndex, 5);
});

test('D2-4 显式接管 force：无视他签新鲜锁夺锁，保存恢复', () => {
  const ds = makeDataStore();
  foreignLock(ds, 'script_d');
  assert.strictEqual(ds.DataStore.acquireScriptLock('script_d').acquired, false);
  const res = ds.DataStore.acquireScriptLock('script_d', { force: true });
  assert.strictEqual(res.acquired, true);
  assert.strictEqual(res.takeover, true);
  ds.DataStore.saveProgress({ scriptId: 'script_d', dialogIndex: 9 });
  assert.strictEqual(ds.DataStore.loadProgress('script_d').dialogIndex, 9);
});

test('D2-5 释放后他签可获取；非持锁方释放/续期不生效', () => {
  const ds = makeDataStore();
  ds.DataStore.acquireScriptLock('script_e');
  assert.strictEqual(ds.DataStore.refreshScriptLock('script_e'), true);
  ds.DataStore.releaseScriptLock('script_e');
  assert.strictEqual(ds.DataStore.holdsScriptLock('script_e'), false);
  // 模拟他签持锁后，本签续期/释放均不生效
  foreignLock(ds, 'script_e');
  assert.strictEqual(ds.DataStore.refreshScriptLock('script_e'), false);
  ds.DataStore.releaseScriptLock('script_e');
  const lockRaw = JSON.parse(ds.localStorage.getItem('st_lock_script_e'));
  assert.strictEqual(lockRaw.tabId, 'tab_other', '不得释放他签的锁');
});

test('D2-6 自己持锁时保存不受守卫影响（单标签正常流）', () => {
  const ds = makeDataStore();
  ds.DataStore.acquireScriptLock('script_f');
  for (let i = 1; i <= 3; i++) {
    ds.DataStore.saveProgress({ scriptId: 'script_f', dialogIndex: i });
  }
  assert.strictEqual(ds.DataStore.loadProgress('script_f').dialogIndex, 3);
  assert.strictEqual(ds.DataStore._blockedSaves, undefined);
});

test('D2-7 复制标签页不能借用原页写锁；显式接管后旧页也不能覆盖', () => {
  const storage = makeStore();
  const sessionA = makeStore();
  const a = makeDataStore({ localStorage: storage, sessionStorage: sessionA }).DataStore;
  const script = 'wuxu_reform';
  a.acquireScriptLock(script);
  a.saveProgress({ scriptId: script, dialogIndex: 42 });

  // A same-origin opener copies the sessionStorage snapshot, but localStorage remains shared.
  const sessionB = sessionA.clone();
  const b = makeDataStore({ localStorage: storage, sessionStorage: sessionB }).DataStore;
  assert.strictEqual(b.acquireScriptLock(script).acquired, false, '复制页必须先显示接管提示');
  assert.strictEqual(b.refreshScriptLock(script), false);
  b.releaseScriptLock(script);
  assert.strictEqual(a.holdsScriptLock(script), true);
  b.saveProgress({ scriptId: script, dialogIndex: 1 });
  assert.strictEqual(a.loadProgress(script).dialogIndex, 42);

  assert.strictEqual(b.acquireScriptLock(script, { force: true }).takeover, true);
  b.saveProgress({ scriptId: script, dialogIndex: 55 });
  a.saveProgress({ scriptId: script, dialogIndex: 2 });
  assert.strictEqual(b.loadProgress(script).dialogIndex, 55);
  b.releaseScriptLock(script);
  assert.strictEqual(a.acquireScriptLock(script).acquired, true);
});

test('D2-8 从同源页打开剧本：显示接管按钮，原页卸载不释放新页的锁', () => {
  const storage = makeStore();
  function page(sessionStorage) {
    const listeners = new Map();
    function element() {
      return {
        children: [], style: {},
        appendChild(child) { child.parentNode = this; this.children.push(child); },
        removeChild(child) { this.children.splice(this.children.indexOf(child), 1); },
      };
    }
    const ds = makeDataStore({
      localStorage: storage, sessionStorage, crypto: globalThis.crypto,
      document: { readyState: 'loading', body: element(), createElement: element, addEventListener() {} },
      setInterval: () => 1, clearInterval() {},
      addEventListener(type, fn) { listeners.set(type, fn); },
    });
    vm.runInContext(fs.readFileSync(root + 'engine.js', 'utf8'), ds, { filename: 'engine.js' });
    return { ds, unload: () => listeners.get('beforeunload')() };
  }
  const session = makeStore();
  const a = page(session);
  const id = a.ds.GAME_CONFIG.scriptId;
  assert.strictEqual(a.ds.ensureScriptLock(), true);
  a.ds.DataStore.saveProgress({ scriptId: id, dialogIndex: 42 });

  const b = page(session.clone());
  assert.strictEqual(b.ds.ensureScriptLock(), false);
  const banner = b.ds.document.body.children[0];
  assert.match(banner.textContent, /本页进度暂不保存/);
  b.ds.DataStore.saveProgress({ scriptId: id, dialogIndex: 1 });
  assert.strictEqual(a.ds.DataStore.loadProgress(id).dialogIndex, 42);

  const take = banner.children.find((button) => button.textContent === '接管，在此页继续');
  take.onclick();
  assert.strictEqual(b.ds.DataStore.holdsScriptLock(id), true);
  a.unload();
  assert.strictEqual(b.ds.DataStore.holdsScriptLock(id), true);
  b.unload();
  const reopened = page(session.clone());
  assert.strictEqual(reopened.ds.ensureScriptLock(), true);
});
