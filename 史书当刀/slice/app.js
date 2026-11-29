import {
  CELL_SEEDS,
  PRESETS,
  buildPage,
  cellsFromPicks,
  deserialize,
  serialize,
  applyPicksToCodex,
  bodyOf,
  resolveName,
  skipName,
  mulberry32,
} from '../dist/core/index.js';
import { readyFonts, renderLongImage, renderShortPage } from './render.js';

const OPTIONS = [
  { pick: 'dual', label: '双', title: '双源并存（2 分）' },
  { pick: 'archiveOnly', label: '档', title: '只录档案（1 分，记谀）' },
  { pick: 'witness', label: '目', title: '只录目击（1 分）' },
  { pick: 'rumor', label: '闻', title: '采信传闻（0.5 分）' },
  { pick: 'blank', label: '空', title: '阙如（0 分）' },
];

const CODEX_KEY = 'shuobei.codex.v1';
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];

const state = {
  picks: new Map(),
  rawName: '',
  defaultName: null,
};

const rng = mulberry32(20261129);
const canvas = document.getElementById('page');
const ctx = canvas.getContext('2d');

function presetFromUrl() {
  const id = new URLSearchParams(location.search).get('pick');
  return id && PRESETS.some((p) => p.id === id) ? id : 'example';
}

function picksArray() {
  return CELL_SEEDS.map((seed) => {
    const pick = state.picks.get(seed.no) ?? 'blank';
    const ev = seed.rumor ? `e${String(seed.no).padStart(2, '0')}` : null;
    return { cellNo: seed.no, eventId: ev, pick };
  });
}

function currentPage() {
  const picks = picksArray();
  const cells = cellsFromPicks(picks);

  let name;
  if (state.rawName.trim() === '') {
    if (state.defaultName === null) {
      state.defaultName = resolveName('', rng).name;
    }
    name = { name: state.defaultName, source: 'default' };
  } else {
    name = resolveName(state.rawName, rng);
  }

  const stored = deserialize(localStorage.getItem(CODEX_KEY));
  const codex = applyPicksToCodex(stored, picks);
  localStorage.setItem(CODEX_KEY, serialize(codex));

  const page = buildPage({ cells, name });
  return { page, cells, codex };
}

function renderPresets(active) {
  const box = document.getElementById('presets');
  box.innerHTML = '';
  for (const p of PRESETS) {
    const b = document.createElement('button');
    b.className = 'preset';
    b.textContent = p.label;
    b.title = p.note;
    b.setAttribute('aria-pressed', String(p.id === active));
    b.addEventListener('click', () => {
      applyPreset(p.id);
      renderPresets(p.id);
    });
    box.appendChild(b);
  }
  const preset = PRESETS.find((p) => p.id === active);
  document.getElementById('preset-note').textContent = preset ? preset.note : '';
}

function renderGrid() {
  const box = document.getElementById('grid');
  box.innerHTML = '';
  for (const seed of CELL_SEEDS) {
    const row = document.createElement('div');
    row.className = 'cell';

    const title = document.createElement('div');
    title.className = 'cell-title';
    title.textContent = `${NUMERALS[seed.no - 1]}　${seed.title}`;
    row.appendChild(title);

    const btns = document.createElement('div');
    btns.className = 'cell-btns';
    for (const opt of OPTIONS) {
      const b = document.createElement('button');
      b.className = 'opt';
      b.textContent = opt.label;
      const disabled = opt.pick === 'rumor' && !seed.rumor;
      b.disabled = disabled;
      b.title = disabled ? '此格无传闻可采' : opt.title;
      b.setAttribute('aria-pressed', String((state.picks.get(seed.no) ?? 'blank') === opt.pick));
      b.addEventListener('click', () => {
        state.picks.set(seed.no, opt.pick);
        renderGrid();
        paint();
      });
      btns.appendChild(b);
    }
    row.appendChild(btns);
    box.appendChild(row);
  }
}

function renderCodex(codex) {
  const box = document.getElementById('codex');
  const list = [...codex.entries].sort((a, b) => {
    const rank = (s) => (s === 'rumor' ? 0 : s === 'canon' ? 1 : 2);
    return rank(a.state) - rank(b.state);
  });
  const shown = list.slice(0, 8);
  box.innerHTML = '';
  for (const e of shown) {
    const item = document.createElement('div');
    item.className = `codex-item ${e.state}`;
    item.innerHTML = `<b>${e.title}</b>　${bodyOf(e)}`;
    box.appendChild(item);
  }
  const rewritten = codex.entries.filter((e) => e.state === 'rumor').length;
  const pending = codex.entries.filter((e) => e.state === 'pending').length;
  document.getElementById('codex-count').textContent =
    pending > 0 ? `${rewritten} 条已改 · ${pending} 待校勘` : `${rewritten} 条已改 · 六十条双版本齐`;
}

function paint() {
  const t0 = performance.now();
  const { page, codex } = currentPage();
  const drawn = renderShortPage(page);
  canvas.width = 750;
  canvas.height = 1334;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(drawn, 0, 0);
  const ms = performance.now() - t0;

  const dv = page.dimensions
    .map((d) => `${d.label} ${d.value.toFixed(1)}`)
    .join('　');
  document.getElementById('stat').innerHTML =
    `证 <strong>${page.score.value}</strong> · ${page.tierLabel}` +
    `<br>双源 ${page.counts.dual}　传闻 ${page.counts.rumor}　阙如 ${page.counts.blank}` +
    `<br><span style="color:#8f8879">${dv}</span>`;
  document.getElementById('timing').textContent = `出页 ${ms.toFixed(0)} ms（判据 3 000 ms 内）`;

  renderCodex(codex);
  return page;
}

function applyPreset(id) {
  const preset = PRESETS.find((p) => p.id === id);
  if (!preset) return;
  state.picks = new Map(Object.entries(preset.map).map(([k, v]) => [Number(k), v]));
  renderGrid();
  paint();
}

function saveLongImage(page) {
  const t0 = performance.now();
  const long = renderLongImage(page);
  const ms = performance.now() - t0;
  long.toBlob((blob) => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `朔北战纪-${page.signature.name}-${page.score.value}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    const total = performance.now() - t0;
    document.getElementById('timing').textContent =
      `长图 ${ms.toFixed(0)} ms · 出片 ${total.toFixed(0)} ms（判据 3 000 ms 内）`;
  }, 'image/png');
}

document.getElementById('save').addEventListener('click', () => saveLongImage(paint()));

document.getElementById('second').addEventListener('click', () => {
  state.picks = new Map();
  state.rawName = '';
  document.getElementById('name').value = '';
  renderGrid();
  paint();
});

document.getElementById('name').addEventListener('input', (e) => {
  state.rawName = e.target.value;
  paint();
});

document.getElementById('name-default').addEventListener('click', () => {
  state.defaultName = resolveName('', rng).name;
  state.rawName = '';
  document.getElementById('name').value = '';
  document.getElementById('name').placeholder = `默认：${state.defaultName}`;
  paint();
});

document.getElementById('name-skip').addEventListener('click', () => {
  state.rawName = skipName().name;
  document.getElementById('name').value = skipName().name;
  paint();
});

const startId = presetFromUrl();
renderPresets(startId);

// 子集字体就绪后再出第一张，免得首帧按回退字体量宽、版式跳一下
readyFonts().then(() => applyPreset(startId));

// 「下一页」不清史库：再进一次页面，仍能看到上一局改写的正文
const storedNow = deserialize(localStorage.getItem(CODEX_KEY));
const rewritten = storedNow.entries.filter((e) => e.state === 'rumor');
if (rewritten.length > 0) {
  const note = document.getElementById('preset-note');
  note.textContent += `　（史库已有 ${rewritten.length} 条被上一局改写）`;
}
