import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const SOURCE = fs.readFileSync(new URL('../assets/js/light-mode.js', import.meta.url), 'utf8');
const KEY = 'st_light_mode';

function storage(store = new Map()) {
    return {
        getItem: (key) => store.get(key) ?? null,
        setItem: (key, value) => { store.set(key, value); }
    };
}

function blocked() {
    throw new DOMException('Fixture: storage unavailable', 'SecurityError');
}

function boot(localStorage, saveData = true) {
    const elements = new Map();
    const rootClasses = new Set();
    const button = {
        textContent: '',
        attributes: {},
        setAttribute(name, value) { this.attributes[name] = value; },
        addEventListener(event, fn) { assert.equal(event, 'click'); this.click = fn; }
    };
    const played = [];
    elements.set('tt-light-toggle', button);
    const appendChild = (element) => { elements.set(element.id, element); };
    const window = {
        AudioManager: {
            playBGM(source) { played.push(source); }
        }
    };
    vm.runInNewContext(SOURCE, {
        window,
        localStorage,
        navigator: { connection: { saveData } },
        document: {
            readyState: 'complete',
            documentElement: { classList: { add: (x) => rootClasses.add(x), remove: (x) => rootClasses.delete(x) } },
            getElementById: (id) => elements.get(id),
            createElement: () => ({ style: {}, setAttribute() {} }),
            querySelectorAll: () => [],
            head: { appendChild },
            body: { appendChild }
        },
        setTimeout: () => 0,
        console: { log() {} }
    });
    return { window, button, rootClasses, played };
}

function assertToggle(page, mode, enabled) {
    assert.equal(page.button.attributes['aria-pressed'], String(enabled));
    assert.equal(page.window.LightMode.mode(), mode);
    assert.equal(page.window.LightMode.enabled(), enabled);
    assert.equal(page.rootClasses.has('tt-light'), enabled);
}

test('存储拒绝时，从页面按钮控制路径关闭自动轻量模式并恢复同一首音乐', () => {
    const inaccessible = { getItem: blocked, setItem: blocked };
    const page = boot(inaccessible);
    assertToggle(page, 'auto', true);
    page.window.AudioManager.playBGM('music/fixture.mp3');
    assert.deepEqual(page.played, []);

    page.button.click();
    assertToggle(page, 'off', false);
    assert.deepEqual(page.played, ['music/fixture.mp3']);

    page.button.click();
    assertToggle(page, 'on', true);
    page.window.AudioManager.playBGM('music/another-fixture.mp3');
    assert.deepEqual(page.played, ['music/fixture.mp3']);
    assertToggle(boot(inaccessible), 'auto', true);
});

test('旧设置可读但禁止写入时，本页能改变开关且不改原值', () => {
    const readOnly = { getItem: () => 'off', setItem: blocked };
    const page = boot(readOnly, false);
    assertToggle(page, 'off', false);
    page.button.click();
    assertToggle(page, 'on', true);
    assert.equal(readOnly.getItem(KEY), 'off');
});

test('写入不报错但读回旧值时，当前页面依然能关掉自动轻量模式', () => {
    const silent = { getItem: () => null, setItem() {} };
    const page = boot(silent);
    assertToggle(page, 'auto', true);
    page.button.click();
    assertToggle(page, 'off', false);
    assert.equal(silent.getItem(KEY), null);
});

test('正常存储继续跨页面生效，无效模式不篡改原设置', () => {
    const store = new Map();
    const working = storage(store);
    const page = boot(working, false);
    assertToggle(page, 'auto', false);
    page.button.click();
    assertToggle(page, 'on', true);
    assert.equal(store.get(KEY), 'on');
    const reopened = boot(working, false);
    assertToggle(reopened, 'on', true);
    assert.equal(reopened.window.LightMode.set('invalid'), true);
    assertToggle(reopened, 'on', true);
    assert.equal(store.get(KEY), 'on');
});

test('写入恢复后重新使用持久设置，不被旧页面覆盖值锁死', () => {
    const store = new Map();
    const working = storage(store);
    let canWrite = false;
    const changing = {
        getItem: working.getItem,
        setItem(key, value) {
            if (!canWrite) blocked();
            working.setItem(key, value);
        }
    };
    const page = boot(changing);
    page.button.click();
    assertToggle(page, 'off', false);
    canWrite = true;
    page.button.click();
    assertToggle(page, 'on', true);
    assert.equal(store.get(KEY), 'on');
    working.setItem(KEY, 'off');
    assert.equal(page.window.LightMode.mode(), 'off');
    assert.equal(page.window.LightMode.enabled(), false);
});
