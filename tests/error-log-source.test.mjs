import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import vm from 'node:vm';

const read = path => fs.readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const html = read('error-log.html');
const pageCode = html.match(/<script>([\s\S]*?)<\/script>/)[1];
const registry = read('script-registry.js');
const dataStore = read('data-store.js');

// Minimal DOM for the actual inline page script. No browser or network is needed.
function element() {
  return {
    nodes: [], handlers: {}, textContent: '',
    classList: { add() {}, remove() {} },
    addEventListener(type, fn) { this.handlers[type] = fn; },
    appendChild(child) { this.nodes.push(child); },
    set innerHTML(markup) {
      this.markup = markup;
      this.nodes = [];
      if (markup.includes('class="redo-btn ')) {
        const button = element();
        button.textContent = '重做';
        button.closest = () => this;
        this.nodes.push(button);
      }
    },
    querySelector(selector) {
      if (selector === '.font-headline') return {
        textContent: this.markup.match(/<p class="font-headline[^"]*">([^<]*)<\/p>/)?.[1] || ''
      };
      if (selector === String.raw`.text-\[10px\]`) return {
        textContent: this.markup.match(/<span class="text-\[10px\][^"]*">([^<]*)<\/span>/)?.[1] || ''
      };
      return null;
    }
  };
}

function runPage(rows) {
  const ids = new Map();
  const filters = ['all', '历史', '道法', '综合'].map(label => {
    const button = element();
    button.getAttribute = key => key === 'data-filter' ? label : null;
    return button;
  });
  const document = {
    getElementById(id) {
      if (!ids.has(id)) ids.set(id, element());
      return ids.get(id);
    },
    querySelectorAll(selector) {
      if (selector === '.filter-btn') return filters;
      if (selector === '.redo-btn') return this.getElementById('errorList').nodes.flatMap(card => card.nodes);
      return [];
    },
    createElement() { return element(); }
  };
  const storage = new Map([['st_wrong_answers', JSON.stringify(rows)]]);
  const localStorage = {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: key => storage.delete(key)
  };
  const location = { href: 'error-log.html' };
  const sandbox = { document, localStorage, location, console };
  sandbox.window = sandbox;
  vm.createContext(sandbox);
  for (const source of [registry, dataStore, pageCode]) vm.runInContext(source, sandbox);
  return {document, filters, location, storage};
}

const fixture = (subject, question) => ({
  subject, question, userAnswer: '测试答案甲', correctAnswer: '测试答案乙',
  explanation: '合成解析', timestamp: 1700000000000
});

const cases = [
  ['法国大革命', '法国大革命使用了哪项术语？', 'french_revolution'],
  ['美国独立战争', '这份证据和法国的关系是什么？', 'american_revolution'],
  ['工业革命', '劳动法规如何落地？', 'industrial_revolution'],
  ['戊戌变法', '这项主张是谁提出的？', 'wuxu_reform'],
  ['辛亥革命', '法国议会能解释这项变革吗？', 'xinhai_revolution'],
  ['历史', '法国大革命和辛亥革命有什么不同？', null],
  [undefined, '法国大革命是否有参考意义？', null],
  ['道法', '居民议事应遵循什么原则？', null]
];

function destination(action, location) {
  if (action.href) return action.href;
  // The original page wires its buttons in a separate loop.
  action.handlers.click?.call(action);
  return location.href;
}

for (const [subject, question, expected] of cases) {
  test('来源目标：' + (subject || '缺少旧记录来源'), () => {
    const rows = [fixture(subject, question)];
    const { document, location, storage } = runPage(rows);
    const [card] = document.getElementById('errorList').nodes;
    assert.ok(card.markup.includes(question));
    const [action] = card.nodes;
    assert.equal(destination(action, location), expected
      ? 'script-detail.html?script=' + expected : 'script-select.html');
    assert.equal(storage.get('st_wrong_answers'), JSON.stringify(rows));
  });
}

test('过滤后仍能定位本卡，记录数量和顺序保持', () => {
  const rows = [
    fixture('历史', '法国大革命与辛亥革命有什么不同？'),
    fixture('道法', '居民议事应遵循什么原则？')
  ];
  const { document, filters, location, storage } = runPage(rows);
  const cards = () => document.getElementById('errorList').nodes;
  assert.deepEqual(cards().map(card => rows.findIndex(row => card.markup.includes(row.question))), [1, 0]);
  filters[1].handlers.click.call(filters[1]);
  assert.equal(document.getElementById('totalCount').textContent, 1);
  assert.equal(cards().length, 1);
  assert.equal(destination(cards()[0].nodes[0], location), 'script-select.html');
  assert.equal(storage.get('st_wrong_answers'), JSON.stringify(rows));
});
