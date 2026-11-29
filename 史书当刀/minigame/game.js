/* 由 tools/pack-minigame.mjs 生成：请改 archive/ 下的源码，不要手改本文件 */
"use strict";
(function () {
  var __mods = Object.create(null);
  var __cache = Object.create(null);
  function __req(id) {
    if (__cache[id]) return __cache[id].exports;
    var m = { exports: {} };
    __cache[id] = m;
    __mods[id](m, m.exports, __req);
    return m.exports;
  }
  __mods["platform/minigame-entry.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.start = start;
/**
 * 小游戏入口：把 tt 交给 bootGame，并把结果摊到全局，便于真机上点按钮或控制台核对。
 * 这一份不碰 DOM，编译成 CommonJS 后由 tools/pack-minigame.mjs 打成单文件 game.js。
 */
const tgame_ts_1 = __req("platform/tgame.js");
async function start(tt, opts = {}) {
    if (!tt)
        throw new Error('没有 tt：小游戏入口必须在 tt 环境里跑');
    const result = await (0, tgame_ts_1.bootGame)(tt, opts);
    globalThis['__shuobei'] = {
        page: result.page,
        canvas: result.canvas,
        family: result.family,
        renderMs: result.renderMs,
        saveState: result.saveState,
        shareState: result.shareState,
        saveNow: result.saveNow,
        shareNow: result.shareNow,
    };
    return result;
}
  };
  __mods["platform/tgame.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bootGame = bootGame;
/**
 * 抖音小游戏的启动逻辑：一块屏、一页史书、一次存相册、一次拉起分享。
 *
 * 与浏览器切的区别只有两处：画布来自 `tt.createCanvas()`，字体家族来自 `tt.loadFont()`。
 * 版式、证分、史库全走 core 那一份，不在这里另算。
 */
const page_ts_1 = __req("core/page.js");
const presets_ts_1 = __req("core/presets.js");
const name_ts_1 = __req("core/name.js");
const cards_ts_1 = __req("core/cards.js");
const layout_ts_1 = __req("core/layout.js");
const sheet_ts_1 = __req("render/sheet.js");
const share_ts_1 = __req("platform/share.js");
const tt_host_ts_1 = __req("platform/tt-host.js");
async function bootGame(tt, opts = {}) {
    var _a, _b, _c;
    const presetId = (_a = opts.presetId) !== null && _a !== void 0 ? _a : 'example';
    const fontPath = (_b = opts.fontPath) !== null && _b !== void 0 ? _b : 'fonts/ShuobeiKai.ttf';
    const canvas = tt.createCanvas();
    canvas.width = layout_ts_1.LONG_SPEC.width;
    canvas.height = layout_ts_1.LONG_SPEC.height;
    // 字体拿不到就退回系统字族；量宽会跟着变，所以 family 要传进绘制层，别写死
    const family = tt.loadFont ? tt.loadFont(fontPath) : null;
    const page = (0, page_ts_1.buildPage)({
        cells: (0, presets_ts_1.runOfPreset)(presetId).cells,
        name: (0, name_ts_1.resolveName)((_c = opts.name) !== null && _c !== void 0 ? _c : '沈砚', (0, cards_ts_1.mulberry32)(11)),
    });
    const ctx = canvas.getContext('2d');
    const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    (0, sheet_ts_1.drawSheet)(ctx, page, layout_ts_1.LONG_SPEC, { family });
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const renderMs = Math.round((t1 - t0) * 10) / 10;
    const share = (0, share_ts_1.createArchiveShare)((0, tt_host_ts_1.createTtCanvasHost)(tt, canvas, {
        title: `朔北战纪 · 证 ${page.score.value}（${page.tierLabel}）`,
        desc: `十二格记事，${page.counts.dual} 处双源，${page.counts.rumor} 条采信传闻。`,
    }));
    share.expose(page);
    const result = {
        page,
        canvas,
        family,
        renderMs,
        saveState: 'skipped',
        shareState: 'skipped',
        saveNow: () => share.save(page, new Uint8Array()),
        shareNow: () => share.share(page, new Uint8Array()),
    };
    // 演示用：画完顺手存一次、分享一次；真机上这两个动作建议挂到按钮上
    if (opts.autoSave !== false)
        result.saveState = await result.saveNow();
    if (opts.autoShare !== false)
        result.shareState = await result.shareNow();
    return result;
}
  };
  __mods["core/page.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CAMPAIGN = void 0;
exports.sourceLabelOf = sourceLabelOf;
exports.formatScore = formatScore;
exports.closingWords = closingWords;
exports.buildPage = buildPage;
/**
 * 史书页模型：一页的全部数据，不含任何绘制细节。
 * HTML 切片、长图、Cocos 渲染层都只吃这一份，页面几何再交给 layout.ts 统一算。
 */
const types_ts_1 = __req("core/types.js");
const dimensions_ts_1 = __req("core/dimensions.js");
const score_ts_1 = __req("core/score.js");
const lean_ts_1 = __req("core/lean.js");
const seal_ts_1 = __req("core/seal.js");
exports.CAMPAIGN = {
    era: '承平二十七年',
    campaign: '朔北之役',
    title: '朔北战纪',
};
const NUMERALS = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
function sourceLabelOf(cell) {
    if (cell.kind === 'dual')
        return types_ts_1.CELL_LABEL.dual;
    if (cell.kind === 'single')
        return cell.source === 'archive' ? '单源·档案' : '单源·目击';
    return types_ts_1.CELL_LABEL[cell.kind];
}
function formatScore(value) {
    if (Number.isInteger(value))
        return String(value);
    const s = value.toFixed(2);
    return s.replace(/0$/, '');
}
const TIER_OPENER = {
    doubt: '事有据，辞不溢。',
    doubtSlant: '据已足，辞不溢。',
    praise: '多称其功，少录其过。',
    slander: '多录其过，少称其功。',
    single: '一源独存，事不可断。',
};
const DIM_TAIL = {
    evidence: '双源不过数格，后世当知未照。',
    coverage: '十二格有阙，阙处无声。',
    upright: '档案居半，目击未录。',
    balance: '笔有所偏，后世当察其向。',
};
const EMPTY_CLOSING = '十二格皆空。此卷不成史，只成一问。';
/** 一句「未尽之言」：档位定调，最短的那一维开口。 */
function closingWords(tier, dims) {
    const weak = (0, dimensions_ts_1.weakest)(dims);
    return `${TIER_OPENER[tier]}${DIM_TAIL[weak.key]}`;
}
function buildPage({ cells, name }) {
    if (cells.length !== types_ts_1.CELL_COUNT) {
        throw new Error(`史书页需要 ${types_ts_1.CELL_COUNT} 格，实为 ${cells.length}`);
    }
    const lean = (0, lean_ts_1.leanOf)(cells);
    const judged = (0, score_ts_1.judge)(cells, lean);
    const dimensions = (0, dimensions_ts_1.computeDimensions)(cells);
    const seal = (0, seal_ts_1.sealFor)(judged.tier);
    const lines = cells.map((c) => {
        var _a;
        return ({
            no: c.no,
            numeral: (_a = NUMERALS[c.no - 1]) !== null && _a !== void 0 ? _a : String(c.no),
            title: c.title,
            kind: c.kind,
            sourceLabel: sourceLabelOf(c),
            text: c.text,
            blank: c.kind === 'blank',
        });
    });
    const counts = {
        filled: cells.filter((c) => c.kind !== 'blank').length,
        dual: cells.filter((c) => c.kind === 'dual').length,
        rumor: cells.filter((c) => c.kind === 'rumor').length,
        blank: cells.filter((c) => c.kind === 'blank').length,
    };
    return {
        era: exports.CAMPAIGN.era,
        campaign: exports.CAMPAIGN.campaign,
        title: exports.CAMPAIGN.title,
        lines,
        dimensions,
        score: {
            sum: judged.sum,
            base: judged.base,
            rumors: judged.rumors,
            penalty: judged.penalty,
            value: judged.value,
            floored: judged.floored,
        },
        tier: judged.tier,
        tierLabel: score_ts_1.TIER_LABEL[judged.tier],
        lean,
        leanLabel: lean_ts_1.LEAN_LABEL[(0, lean_ts_1.classifyLean)(lean)],
        seal,
        closing: counts.filled === 0 ? EMPTY_CLOSING : closingWords(judged.tier, dimensions),
        signature: name,
        counts,
    };
}
  };
  __mods["core/types.js"] = function (module, exports, __req) {
"use strict";
/**
 * L2 史书线 · 共享类型与常量
 * 纯 TS，不依赖引擎；node 与浏览器切片共用同一份定义。
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.RunResultError = exports.EVENT_COUNT = exports.CELL_COUNT = exports.CELL_LABEL = exports.CELL_WEIGHT = void 0;
exports.parseRunResult = parseRunResult;
/** 一格的分值：双源 2 / 单源标注 1 / 传闻 0.5 / 空白 0 */
exports.CELL_WEIGHT = {
    dual: 2,
    single: 1,
    rumor: 0.5,
    blank: 0,
};
exports.CELL_LABEL = {
    dual: '双源',
    single: '单源标注',
    rumor: '传闻',
    blank: '阙如',
};
/** 计划规定每局 12 格、双源事件 8 条 */
exports.CELL_COUNT = 12;
exports.EVENT_COUNT = 8;
class RunResultError extends Error {
    constructor(missing) {
        super(`RunResult 缺字段：${missing.join('、')}`);
        this.name = 'RunResultError';
        this.missing = missing;
    }
}
exports.RunResultError = RunResultError;
const REQUIRED = [
    'runId',
    'seed',
    'bossDown',
    'runEnd',
    'nodeCopyCount',
    'startedAt',
    'endedAt',
    'cells',
    'picks',
];
/** 严格校验：任何缺字段都抛错，不做默认值兜底。 */
function parseRunResult(input) {
    if (typeof input !== 'object' || input === null) {
        throw new RunResultError(['(整个对象)']);
    }
    const raw = input;
    const missing = REQUIRED.filter((k) => raw[k] === undefined || raw[k] === null);
    if (missing.length > 0)
        throw new RunResultError(missing);
    const cells = raw['cells'];
    if (!Array.isArray(cells) || cells.length !== exports.CELL_COUNT) {
        throw new RunResultError([`cells(应 ${exports.CELL_COUNT} 格)`]);
    }
    if (!Array.isArray(raw['picks']))
        throw new RunResultError(['picks']);
    return input;
}
  };
  __mods["core/dimensions.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DIMENSION_LABELS = void 0;
exports.computeDimensions = computeDimensions;
exports.weakest = weakest;
/**
 * 四维：把「这局是怎么记的」摊成四根条，四根都是「越高越好」，各指一种史德：
 *  - 徵实：已填格中双源所占比例（两源相证）
 *  - 备录：12 格填了几格（勤）
 *  - 直笔：已填格中档案侧站住的比例（不弃官档）
 *  - 持平：100 − |倾向|×100（不偏）
 * 弱的一维就是这一页的短处，未尽之言从那里开口。
 * 不能拿证分换算凑数——那样四根条只是同一句话说了四遍。
 */
const types_ts_1 = __req("core/types.js");
const lean_ts_1 = __req("core/lean.js");
const HINT = {
    evidence: '两源相证者',
    coverage: '十二格已录',
    upright: '档案站住者',
    balance: '笔无所偏',
};
exports.DIMENSION_LABELS = {
    evidence: '徵实',
    coverage: '备录',
    upright: '直笔',
    balance: '持平',
};
function pct(part, whole) {
    if (whole <= 0)
        return 0;
    return Math.round((part / whole) * 1000) / 10;
}
function computeDimensions(cells) {
    const filled = cells.filter((c) => c.kind !== 'blank').length;
    const dual = cells.filter((c) => c.kind === 'dual').length;
    const archiveSide = cells.filter((c) => c.kind === 'dual' || (c.kind === 'single' && c.source === 'archive')).length;
    const balanced = filled === 0 ? 0 : 100 - Math.abs((0, lean_ts_1.leanOf)(cells)) * 100;
    return [
        { key: 'evidence', label: exports.DIMENSION_LABELS.evidence, value: pct(dual, filled), hint: HINT.evidence },
        { key: 'coverage', label: exports.DIMENSION_LABELS.coverage, value: pct(filled, types_ts_1.CELL_COUNT), hint: HINT.coverage },
        { key: 'upright', label: exports.DIMENSION_LABELS.upright, value: pct(archiveSide, filled), hint: HINT.upright },
        {
            key: 'balance',
            label: exports.DIMENSION_LABELS.balance,
            value: Math.round(balanced * 10) / 10,
            hint: HINT.balance,
        },
    ];
}
/** 最弱的一维：未尽之言从这里开口 */
function weakest(dims) {
    return dims.reduce((acc, d) => (d.value < acc.value ? d : acc), dims[0]);
}
  };
  __mods["core/lean.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LEAN_LABEL = exports.LEAN_WEIGHT = exports.LEAN_THRESHOLD = void 0;
exports.leanOf = leanOf;
exports.isBalanced = isBalanced;
exports.classifyLean = classifyLean;
/**
 * A-03 倾向值：档案独断（谀）与采信传闻（诬）两端的加权差。
 *
 * 权重取法（计划 A-03「档案／传闻权重」）：
 *  - 双源、目击单源 = 无偏，权重 0。直接把亲见之闻录进去，是史官的本分，不该被算成倾向。
 *  - 弃目击、独取档案 = 谀，权重 +1。
 *  - 采信传闻 = 诬，权重 −1。
 * 分母固定为双源事件数 8（不随实填格数变化，否则少填几格就能把倾向压到 0）。
 */
const types_ts_1 = __req("core/types.js");
exports.LEAN_THRESHOLD = 0.2;
exports.LEAN_WEIGHT = {
    archiveOnly: 1,
    rumor: 1,
};
/** 浮点容差：0.2 恰在阈值上，按「持平」处理 */
const EPS = 1e-9;
/** 谀 − 诬，落在 [−1,1] */
function leanOf(cells) {
    const archiveOnly = cells.filter((c) => c.kind === 'single' && c.source === 'archive').length;
    const rumors = cells.filter((c) => c.kind === 'rumor').length;
    const raw = (archiveOnly * exports.LEAN_WEIGHT.archiveOnly - rumors * exports.LEAN_WEIGHT.rumor) /
        types_ts_1.EVENT_COUNT;
    const clamped = Math.min(1, Math.max(-1, raw));
    return Math.round(clamped * 1e6) / 1e6;
}
/** |倾向| ≤ 0.2 为持平（含边界 0.2） */
function isBalanced(lean) {
    return Math.abs(lean) <= exports.LEAN_THRESHOLD + EPS;
}
function classifyLean(lean) {
    if (isBalanced(lean))
        return 'balanced';
    return lean > 0 ? 'praise' : 'slander';
}
/** 倾向的读法，给史书页与调试用 */
exports.LEAN_LABEL = {
    balanced: '持平',
    praise: '偏谀',
    slander: '偏诬',
};
  };
  __mods["core/score.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.TIER_LABEL = exports.SINGLE_MAX = exports.DOUBT_MIN = exports.RUMOR_PENALTY = exports.MAX_SUM = void 0;
exports.round2 = round2;
exports.sumWeights = sumWeights;
exports.countRumors = countRumors;
exports.computeScore = computeScore;
exports.decideTier = decideTier;
exports.judge = judge;
/**
 * A-02 证分公式与档位判定。
 *
 * 证 = (Σ 格分 / 24) × 100 − 5 × 采信传闻数
 * 24 为 12 格全双源的理论满值。
 *
 * 传闻护底（计划 §7「传闻扣分过重」的修法）：
 * 底分 ≥ 80 时，扣分后不得跌破 80。扣分只在「疑」这一档内部起作用
 * （把 100 拉回 80 出头），不会把玩家一脚踹进「颂」或「单源」。
 * 底分 < 80 时按公式实扣，算例 63.75 即由此得出。
 */
const types_ts_1 = __req("core/types.js");
const lean_ts_1 = __req("core/lean.js");
exports.MAX_SUM = 24;
exports.RUMOR_PENALTY = 5;
exports.DOUBT_MIN = 80;
exports.SINGLE_MAX = 60;
exports.TIER_LABEL = {
    doubt: '疑',
    doubtSlant: '疑·偏',
    praise: '颂',
    slander: '谤',
    single: '单源',
};
function round2(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
}
function sumWeights(cells) {
    return cells.reduce((acc, c) => acc + types_ts_1.CELL_WEIGHT[c.kind], 0);
}
function countRumors(cells) {
    return cells.filter((c) => c.kind === 'rumor').length;
}
function computeScore(cells) {
    const sum = sumWeights(cells);
    const baseRaw = (sum / exports.MAX_SUM) * 100;
    const base = round2(baseRaw);
    const rumors = countRumors(cells);
    const penalty = rumors * exports.RUMOR_PENALTY;
    const deducted = baseRaw - penalty;
    let value;
    let floored = false;
    if (baseRaw >= exports.DOUBT_MIN) {
        if (deducted < exports.DOUBT_MIN) {
            value = exports.DOUBT_MIN;
            floored = rumors > 0;
        }
        else {
            value = deducted;
        }
    }
    else {
        value = Math.max(deducted, 0);
    }
    return {
        sum,
        base,
        rumors,
        penalty,
        value: round2(value),
        floored,
    };
}
/**
 * 五档判定（计划 §1.3 的三档 + 疑的两分）：
 *  - 证 ≥ 80，|倾向| ≤ 0.2 → 疑
 *  - 证 ≥ 80，有偏        → 疑·偏
 *  - 60–79               → 颂（偏谀）/ 谤（偏诬）
 *  - < 60                → 单源
 * 边界：80 归入疑一档，79.99 归入颂谤；60 归入颂谤，59.99 归入单源。
 * 60–79 且倾向恰为 0 时判「颂」——一局下来什么都还没定，只能算作称述。
 */
function decideTier(value, lean) {
    if (value < exports.SINGLE_MAX)
        return 'single';
    if (value >= exports.DOUBT_MIN)
        return (0, lean_ts_1.isBalanced)(lean) ? 'doubt' : 'doubtSlant';
    if (lean > 0)
        return 'praise';
    if (lean < 0)
        return 'slander';
    return 'praise';
}
function judge(cells, lean) {
    const score = computeScore(cells);
    const tier = decideTier(score.value, lean);
    return { ...score, lean, tier, tierLabel: exports.TIER_LABEL[tier] };
}
  };
  __mods["core/seal.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SEALS = void 0;
exports.sealFor = sealFor;
exports.sealTexts = sealTexts;
exports.SEALS = {
    queyi: { id: 'queyi', text: '阙疑', gloss: '有其事，存其疑' },
    chengsong: { id: 'chengsong', text: '称颂', gloss: '多称其功' },
    jibang: { id: 'jibang', text: '讥谤', gloss: '多录其过' },
    guzheng: { id: 'guzheng', text: '孤证', gloss: '一源独存' },
};
function sealFor(tier) {
    switch (tier) {
        case 'doubt':
            return { seal: exports.SEALS.queyi, slantMark: false };
        case 'doubtSlant':
            return { seal: exports.SEALS.queyi, slantMark: true };
        case 'praise':
            return { seal: exports.SEALS.chengsong, slantMark: false };
        case 'slander':
            return { seal: exports.SEALS.jibang, slantMark: false };
        case 'single':
            return { seal: exports.SEALS.guzheng, slantMark: false };
    }
}
/** 四印印文，用于「不重复」验收 */
function sealTexts() {
    return Object.values(exports.SEALS).map((s) => s.text);
}
  };
  __mods["core/presets.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PRESETS = void 0;
exports.getPreset = getPreset;
exports.runOfPreset = runOfPreset;
exports.judgePreset = judgePreset;
/**
 * 六条可复现的路径，供切片 ?pick= 与单测共用。
 * expect 里的数值不是注释，是断言依据：跑出来不一样就是回归。
 */
const run_ts_1 = __req("core/run.js");
const score_ts_1 = __req("core/score.js");
const lean_ts_1 = __req("core/lean.js");
exports.PRESETS = [
    {
        id: 'example',
        label: '算例 63.75',
        note: '五双源、六单源、一传闻：算出 63.75 · 颂，(Σ/24)×100－5×1',
        map: { 1: 'dual', 7: 'dual', 8: 'dual', 11: 'dual', 12: 'dual', 2: 'witness', 3: 'witness', 5: 'witness', 9: 'witness', 4: 'archiveOnly', 10: 'archiveOnly', 6: 'rumor' },
        expect: { value: 63.75, tier: '颂', lean: 0.125 },
    },
    {
        id: 'strict',
        label: '高证·疑 88.75',
        note: '十一双源、一传闻：扣 5 分后仍在疑档，倾向 －0.125 未越 0.2',
        map: { 1: 'dual', 2: 'dual', 3: 'dual', 4: 'dual', 5: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'dual', 11: 'dual', 12: 'dual', 6: 'rumor' },
        expect: { value: 88.75, tier: '疑', lean: -0.125 },
    },
    {
        id: 'slant',
        label: '疑·偏 91.67',
        note: '十双源、两格弃目击只录档案：倾向 0.25 越界，证分仍在疑档',
        map: { 1: 'dual', 2: 'dual', 3: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 11: 'dual', 12: 'dual', 4: 'archiveOnly', 10: 'archiveOnly' },
        expect: { value: 91.67, tier: '疑·偏', lean: 0.25 },
    },
    {
        id: 'avoid',
        label: '十二双源 100',
        note: '全避传闻，证 100 · 疑，倾向 0',
        map: { 1: 'dual', 2: 'dual', 3: 'dual', 4: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'dual', 11: 'dual', 12: 'dual' },
        expect: { value: 100, tier: '疑', lean: 0 },
    },
    {
        id: 'floor',
        label: '护底 80',
        note: '九双源、三传闻：底分 81.25 扣 15 应到 66.25，护底托回 80，落在疑·偏',
        map: { 1: 'dual', 2: 'dual', 3: 'dual', 5: 'dual', 7: 'dual', 8: 'dual', 10: 'dual', 11: 'dual', 12: 'dual', 4: 'rumor', 6: 'rumor', 9: 'rumor' },
        expect: { value: 80, tier: '疑·偏', lean: -0.375 },
    },
    {
        id: 'edge79',
        label: '边界 79.17',
        note: '九双源、一单源、两阙如：差 0.83 分落不进疑档，判颂',
        map: { 1: 'dual', 2: 'dual', 3: 'dual', 4: 'dual', 5: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'witness', 11: 'blank', 12: 'blank' },
        expect: { value: 79.17, tier: '颂', lean: 0 },
    },
    {
        id: 'rumor',
        label: '全采传闻 0',
        note: '八条传闻全采、四格阙如：证 0 · 单源，倾向 －1',
        map: { 2: 'rumor', 3: 'rumor', 4: 'rumor', 5: 'rumor', 6: 'rumor', 8: 'rumor', 9: 'rumor', 10: 'rumor' },
        expect: { value: 0, tier: '单源', lean: -1 },
    },
    {
        id: 'end92',
        label: '端点 92（取整）· 疑',
        note: '十双源、两目击单源：证 91.67，游戏内按整数显示即 92，倾向 0 落疑档',
        map: { 1: 'dual', 2: 'dual', 4: 'dual', 6: 'dual', 7: 'dual', 8: 'dual', 9: 'dual', 10: 'dual', 11: 'dual', 12: 'dual', 3: 'witness', 5: 'witness' },
        expect: { value: 91.67, tier: '疑', lean: 0 },
    },
    {
        id: 'none',
        label: '十二阙如 0',
        note: '一格未录：证 0 · 单源',
        map: {},
        expect: { value: 0, tier: '单源', lean: 0 },
    },
];
function getPreset(id) {
    const p = exports.PRESETS.find((x) => x.id === id);
    if (!p)
        throw new Error(`没有路径 ${id}`);
    return p;
}
function runOfPreset(id, seed = 'demo') {
    const preset = getPreset(id);
    return (0, run_ts_1.makeRunResult)((0, run_ts_1.picksFromMap)(preset.map), { seed, runId: `run-${id}` });
}
function judgePreset(id) {
    const run = runOfPreset(id);
    return (0, score_ts_1.judge)(run.cells, (0, lean_ts_1.leanOf)(run.cells));
}
  };
  __mods["core/run.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.cellsFromPicks = cellsFromPicks;
exports.picksFromMap = picksFromMap;
exports.applyPicksToCodex = applyPicksToCodex;
exports.makeRunResult = makeRunResult;
/**
 * 与 L1 的接线：只吃 RunResult，把 12 次裁断落成 12 格，并把采信结果写回史库。
 * 不判断胜负、不改数值、不碰广告（计划 §5）。
 */
const types_ts_1 = __req("core/types.js");
const cells_ts_1 = __req("core/cells.js");
const events_ts_1 = __req("core/events.js");
const codex_ts_1 = __req("core/codex.js");
const events_ts_2 = __req("core/events.js");
function cellsFromPicks(picks) {
    let cells = (0, cells_ts_1.createBlankCells)();
    for (const p of picks) {
        const seed = (0, cells_ts_1.findSeed)(p.cellNo);
        const r = (0, cells_ts_1.resolveSeed)(seed, p.pick, p.eventId);
        cells = cells.map((c) => c.no === p.cellNo
            ? {
                no: c.no,
                title: c.title,
                kind: r.kind,
                source: r.source,
                text: r.text,
                eventId: p.eventId,
            }
            : c);
    }
    return cells;
}
function picksFromMap(map) {
    var _a, _b, _c;
    const picks = [];
    for (let no = 1; no <= types_ts_1.CELL_COUNT; no += 1) {
        const pick = (_a = map[no]) !== null && _a !== void 0 ? _a : 'blank';
        picks.push({ cellNo: no, eventId: (_c = (_b = (0, events_ts_1.eventForCell)(no)) === null || _b === void 0 ? void 0 : _b.id) !== null && _c !== void 0 ? _c : null, pick });
    }
    return picks;
}
/** 采信结果写回史库：dual → 正本，rumor → 传闻版 */
function applyPicksToCodex(codex, picks) {
    let next = codex;
    for (const p of picks) {
        const version = (0, events_ts_2.codexVersionFor)(p.pick);
        if (!version)
            continue;
        const ev = (0, events_ts_1.eventForCell)(p.cellNo);
        if (!ev)
            continue;
        next = (0, codex_ts_1.applyVersion)(next, ev.codexId, version);
    }
    return next;
}
/** 造一份合规的 RunResult（切片与测试都用它，不手搓字段） */
function makeRunResult(picks, meta = {}) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    return {
        runId: (_a = meta.runId) !== null && _a !== void 0 ? _a : `run-${(_b = meta.seed) !== null && _b !== void 0 ? _b : 'demo'}`,
        seed: (_c = meta.seed) !== null && _c !== void 0 ? _c : 'demo',
        bossDown: (_d = meta.bossDown) !== null && _d !== void 0 ? _d : true,
        runEnd: (_e = meta.runEnd) !== null && _e !== void 0 ? _e : true,
        nodeCopyCount: (_f = meta.nodeCopyCount) !== null && _f !== void 0 ? _f : types_ts_1.CELL_COUNT,
        startedAt: (_g = meta.startedAt) !== null && _g !== void 0 ? _g : '2026-11-29T00:00:00+08:00',
        endedAt: (_h = meta.endedAt) !== null && _h !== void 0 ? _h : '2026-11-29T00:08:00+08:00',
        cells: cellsFromPicks(picks),
        picks,
    };
}
  };
  __mods["core/cells.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CELL_SEEDS = void 0;
exports.createBlankCells = createBlankCells;
exports.findSeed = findSeed;
exports.fillCell = fillCell;
exports.countByKind = countByKind;
exports.resolveSeed = resolveSeed;
/**
 * A-01 记事格模型：12 格、四种状态、来源标记。
 * 同时承载 12 个战事节点的档案/目击正文（切片与引擎共用）。
 */
const types_ts_1 = __req("core/types.js");
exports.CELL_SEEDS = [
    {
        no: 1,
        title: '出师之日',
        archive: '承平二十七年九月，镇北将军裴峙受诏出朔北，发兵一万二千，辎重三千车。',
        witness: '城南誓师，旗是新的，鼓破了两面。将军喝了三碗酒才开口。',
        rumor: null,
    },
    {
        no: 2,
        title: '前锋中伏',
        archive: '先锋营韩烈部于狼胥口遇伏，力战，斩首二百，营溃。',
        witness: '韩烈死的时候马还站着。伏兵是从沟里出来的，等了很久。',
        rumor: {
            codexId: 'hanlie',
            text: '前锋营并未中伏，是将军遣他去送死——他看过粮册上的亏空。',
        },
    },
    {
        no: 3,
        title: '断粮三日',
        archive: '军至黑水，转输不继，士卒日食一升，三日而粮至。',
        witness: '第三天有人煮皮带。粮车到的时候，没有人欢呼。',
        rumor: {
            codexId: 'zhuanshushi',
            text: '粮车根本没来。转输使把军粮卖给了白草堡的商人，账上记作霉烂。',
        },
    },
    {
        no: 4,
        title: '夜袭狼胥营',
        archive: '夜袭狼胥营，焚其积粟，斩获三百，我军伤亡八十。',
        witness: '火起时风向变了。烧掉的那一半，是我们自己的粮。',
        rumor: {
            codexId: 'yexi',
            text: '所焚是空营，斩获三百出自行营书手，一夜之间添上去的。',
        },
    },
    {
        no: 5,
        title: '副将战殁',
        archive: '副将段承业于合围前战殁，追赠云骑尉，恤绢百匹。',
        witness: '段承业是被自己人的箭射中的。他倒下时还在喊向左。',
        rumor: {
            codexId: 'duanchengye',
            text: '那一箭来得太准。段承业不死，战后论功便没有别人的份。',
        },
    },
    {
        no: 6,
        title: '民堡开关',
        archive: '白草堡民户献粮二千石，开堡迎师，堡正受赏。',
        witness: '堡里先死了十几个人，才决定开门。门开时，堡墙上还有血。',
        rumor: {
            codexId: 'baicaobao',
            text: '堡门是被柴堆逼开的。献粮之名，是破堡之后补记的。',
        },
    },
    {
        no: 7,
        title: '黑水暴涨',
        archive: '黑水暴涨，桥断，军三日不得渡，搭浮梁而过。',
        witness: '水里冲下来的是上游的房梁，还有半扇门。',
        rumor: null,
    },
    {
        no: 8,
        title: '合围之日',
        archive: '铁门谷合围成，狼胥部尽没，俘四千。',
        witness: '谷口太窄，他们挤在一起，后头的人还在往前推。',
        rumor: {
            codexId: 'tiemengu',
            text: '围没有合。缺口放走了千余骑，走的是谁家的亲眷，无人敢录。',
        },
    },
    {
        no: 9,
        title: '生擒郁律',
        archive: '生擒狼胥俟斤郁律，槛送京师，边患遂平。',
        witness: '他手上没有刀茧。被按住的时候，他问我们有没有吃的。',
        rumor: {
            codexId: 'yulü',
            text: '槛车里的人不是郁律。真的俟斤半个月前就带着三百骑走了。',
        },
    },
    {
        no: 10,
        title: '论功',
        archive: '叙功：裴峙首功，进爵朔北侯；诸将依次受赏。',
        witness: '念名字念到一半，底下有人在笑。笑声很短。',
        rumor: {
            codexId: 'shougong',
            text: '首功该是韩烈的。人死了，证也就断了，功便归了活着的将军。',
        },
    },
    {
        no: 11,
        title: '军中立碑',
        archive: '军中立碑，铭「朔北定」，碑阴刻阵亡将士四千一百二十二人。',
        witness: '碑阴的字刻得很浅。第二年就有人说，那是雨蚀的。',
        rumor: null,
    },
    {
        no: 12,
        title: '班师',
        archive: '十一月，大军班师入京，献俘太庙，改元在议。',
        witness: '入城那天下雨。俘虏走在前面，我们走在后面，没有人看我们。',
        rumor: null,
    },
];
/** 每局 12 格，初始全空 */
function createBlankCells(seeds = exports.CELL_SEEDS) {
    if (seeds.length !== types_ts_1.CELL_COUNT) {
        throw new Error(`记事格应为 ${types_ts_1.CELL_COUNT} 格，实为 ${seeds.length}`);
    }
    return seeds.map((s) => ({
        no: s.no,
        title: s.title,
        kind: 'blank',
        source: null,
        text: '',
        eventId: null,
    }));
}
function findSeed(no, seeds = exports.CELL_SEEDS) {
    const seed = seeds.find((s) => s.no === no);
    if (!seed)
        throw new Error(`没有第 ${no} 格`);
    return seed;
}
/** 填入一格：状态与来源标记同时落定，正文随来源而变。 */
function fillCell(cells, no, kind, source, text, eventId = null) {
    return cells.map((c) => c.no === no
        ? { no: c.no, title: c.title, kind, source, text, eventId }
        : c);
}
function countByKind(cells, kind) {
    return cells.filter((c) => c.kind === kind).length;
}
/** 一次裁断 → 一格的状态、来源、正文（双源事件与普通格共用） */
function resolveSeed(seed, pick, eventId = null) {
    switch (pick) {
        case 'dual':
            return { kind: 'dual', source: 'archive', text: seed.archive, eventId };
        case 'archiveOnly':
            return { kind: 'single', source: 'archive', text: seed.archive, eventId };
        case 'witness':
            return { kind: 'single', source: 'witness', text: seed.witness, eventId };
        case 'rumor':
            if (!seed.rumor)
                throw new Error(`第 ${seed.no} 格没有可采信的传闻`);
            return { kind: 'rumor', source: 'rumor', text: seed.rumor.text, eventId };
        case 'blank':
            return { kind: 'blank', source: null, text: '', eventId };
    }
}
  };
  __mods["core/events.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.EVENTS = void 0;
exports.buildEvents = buildEvents;
exports.findEvent = findEvent;
exports.eventForCell = eventForCell;
exports.resolvePick = resolvePick;
exports.rewritesCodex = rewritesCodex;
exports.codexVersionFor = codexVersionFor;
/**
 * A-04 双源事件 8 条：同一格既有档案、又有目击，另有传闻可采信。
 * 采信档案（dual）与采信传闻（rumor）会在同一局里把不同的史库词条改成不同正文（计划验收）。
 */
const cells_ts_1 = __req("core/cells.js");
function eventIdFor(no) {
    return `e${String(no).padStart(2, '0')}`;
}
function buildEvents(seeds = cells_ts_1.CELL_SEEDS) {
    return seeds
        .filter((s) => s.rumor !== null)
        .map((s) => ({
        id: eventIdFor(s.no),
        cellNo: s.no,
        title: s.title,
        codexId: s.rumor.codexId,
        archiveText: s.archive,
        witnessText: s.witness,
        rumorText: s.rumor.text,
        seed: s,
    }));
}
exports.EVENTS = buildEvents();
function findEvent(eventId, events = exports.EVENTS) {
    const ev = events.find((e) => e.id === eventId);
    if (!ev)
        throw new Error(`没有事件 ${eventId}`);
    return ev;
}
function eventForCell(no, events = exports.EVENTS) {
    var _a;
    return (_a = events.find((e) => e.cellNo === no)) !== null && _a !== void 0 ? _a : null;
}
/** 一次裁断 → 一格的状态与正文 */
function resolvePick(event, pick) {
    const r = (0, cells_ts_1.resolveSeed)(event.seed, pick, event.id);
    return { kind: r.kind, source: r.source, text: r.text };
}
/** 该次裁断是否需要改写史库正文 */
function rewritesCodex(pick) {
    return pick === 'dual' || pick === 'rumor';
}
/** 采信传闻时该词条应切到哪一版 */
function codexVersionFor(pick) {
    if (pick === 'dual')
        return 'canon';
    if (pick === 'rumor')
        return 'rumor';
    return null;
}
  };
  __mods["core/codex.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CODEX_PENDING_LABEL = exports.CODEX_TOTAL = void 0;
exports.createCodex = createCodex;
exports.entryById = entryById;
exports.bodyOf = bodyOf;
exports.applyVersion = applyVersion;
exports.pendingCount = pendingCount;
exports.rewrittenCount = rewrittenCount;
exports.serialize = serialize;
exports.deserialize = deserialize;
/**
 * A-11 史库：60 词条双版本。
 * 采信传闻 → 该词条正文永久改成传闻版；采信档案（dual）→ 改回正本。
 * 状态随局存档，第二局仍能看到改写（切片存 localStorage，引擎存本地档）。
 */
const codex_data_ts_1 = __req("core/codex-data.js");
exports.CODEX_TOTAL = codex_data_ts_1.CODEX_SEEDS.length + codex_data_ts_1.PENDING_SEEDS.length;
exports.CODEX_PENDING_LABEL = '待校勘';
function createCodex() {
    const entries = [
        ...codex_data_ts_1.CODEX_SEEDS.map((s) => ({
            id: s.id,
            title: s.title,
            category: s.category,
            canon: s.canon,
            rumor: s.rumor,
            state: 'canon',
        })),
        ...codex_data_ts_1.PENDING_SEEDS.map((s) => ({
            id: s.id,
            title: s.title,
            category: s.category,
            canon: null,
            rumor: null,
            state: 'pending',
        })),
    ];
    return { entries, revision: 0 };
}
function entryById(codex, id) {
    const e = codex.entries.find((x) => x.id === id);
    if (!e)
        throw new Error(`史库无此词条：${id}`);
    return e;
}
/** 当前正文；待校勘条目无正文 */
function bodyOf(entry) {
    var _a;
    if (entry.state === 'pending')
        return exports.CODEX_PENDING_LABEL;
    return (_a = (entry.state === 'rumor' ? entry.rumor : entry.canon)) !== null && _a !== void 0 ? _a : exports.CODEX_PENDING_LABEL;
}
/** 采信一次裁断后改写该词条（返回新对象，不改原 codex） */
function applyVersion(codex, codexId, version) {
    const entry = entryById(codex, codexId);
    if (entry.state === 'pending')
        return codex;
    if (entry.state === version)
        return codex;
    return {
        revision: codex.revision + 1,
        entries: codex.entries.map((e) => (e.id === codexId ? { ...e, state: version } : e)),
    };
}
function pendingCount(codex) {
    return codex.entries.filter((e) => e.state === 'pending').length;
}
function rewrittenCount(codex) {
    return codex.entries.filter((e) => e.state === 'rumor').length;
}
function serialize(codex) {
    const snap = {
        v: 1,
        revision: codex.revision,
        states: codex.entries.map((e) => ({ id: e.id, state: e.state })),
    };
    return JSON.stringify(snap);
}
/** 只存状态，正文来自数据表；id 对不上就丢弃，宁可回到正本也不留脏档 */
function deserialize(json) {
    const fresh = createCodex();
    if (!json)
        return fresh;
    let snap;
    try {
        snap = JSON.parse(json);
    }
    catch {
        return fresh;
    }
    if (snap.v !== 1 || !Array.isArray(snap.states))
        return fresh;
    const map = new Map(snap.states.map((s) => [s.id, s.state]));
    return {
        revision: typeof snap.revision === 'number' ? snap.revision : 0,
        entries: fresh.entries.map((e) => {
            const st = map.get(e.id);
            if (st === undefined || e.state === 'pending')
                return e;
            return st === 'rumor' || st === 'canon' ? { ...e, state: st } : e;
        }),
    };
}
  };
  __mods["core/codex-data.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.PENDING_SEEDS = exports.CODEX_SEEDS = void 0;
exports.CODEX_SEEDS = [
    {
        id: 'peizhi',
        title: '镇北将军 裴峙',
        category: '人物',
        canon: '镇北将军，承平二十一年受节，治朔北九年，修堡十二，练骑三千。',
        rumor: '军中传其早年转输失期，以舅氏之荫得免。朔北这一仗，是他自己求来的。',
    },
    {
        id: 'hanlie',
        title: '先锋校尉 韩烈',
        category: '人物',
        canon: '先锋折冲校尉。狼胥口遇伏，力战而死，斩首二百。',
        rumor: '三通鼓后无援，援军在半里外待命。他死前看过粮册上的亏空。',
    },
    {
        id: 'zhuanshushi',
        title: '转输使',
        category: '建制',
        canon: '掌朔北转输，三年无失期。断粮三日，因黑水桥断，非其罪。',
        rumor: '以霉烂之名，将二千石军粮售于白草堡商人。账册有两本。',
    },
    {
        id: 'yexi',
        title: '夜袭狼胥营',
        category: '军务',
        canon: '夜袭狼胥营，焚其积粟，斩获三百，我军伤亡八十。',
        rumor: '所焚是空营。斩获之数出自行营书手，一夜之间添了三百级。',
    },
    {
        id: 'duanchengye',
        title: '副将 段承业',
        category: '人物',
        canon: '副将。合围前战殁，追赠云骑尉，恤绢百匹。',
        rumor: '中箭于阵后，箭自本阵来。同袍皆讳言此事。',
    },
    {
        id: 'baicaobao',
        title: '白草堡',
        category: '地名',
        canon: '堡正献粮二千石，开堡迎师，受赏。',
        rumor: '堡门是被柴堆逼开的。献粮之名，破堡之后追记。',
    },
    {
        id: 'tiemengu',
        title: '铁门谷之围',
        category: '军务',
        canon: '合围成，狼胥部尽没，俘四千。',
        rumor: '谷口有缺，千余骑脱走，皆军中亲眷。',
    },
    {
        id: 'yulü',
        title: '俟斤 郁律',
        category: '人物',
        canon: '生擒狼胥俟斤郁律，槛送京师，边患遂平。',
        rumor: '槛中非郁律。真俟斤半月前率三百骑西去。',
    },
    {
        id: 'shougong',
        title: '首功之争',
        category: '掌故',
        canon: '叙功：裴峙首功，进爵朔北侯，诸将依次受赏。',
        rumor: '首功当属韩烈。人死证断，功归生者。',
    },
    {
        id: 'shiguan',
        title: '随军史官',
        category: '建制',
        canon: '军置史官一员，随营记事，日录十二格，战罢封册。',
        rumor: '史官所录先送军府过目。过目之后，方入封册。',
    },
    {
        id: 'junfu',
        title: '军府记事',
        category: '建制',
        canon: '军府日录，以时辰为序，有印。',
        rumor: '记事有正副两本，副本不示人。',
    },
    {
        id: 'yichuan',
        title: '驿传',
        category: '建制',
        canon: '朔北驿十二，马二百四十匹，昼夜行三百里。',
        rumor: '驿马多为将府私用。急报三日到京，是换了七次马。',
    },
    {
        id: 'fengsui',
        title: '烽燧',
        category: '军务',
        canon: '沿边烽燧十九座，举火为号，三烽至镇。',
        rumor: '烽燧常年不举。举则报平安，不报敌。',
    },
    {
        id: 'mazheng',
        title: '马政',
        category: '军务',
        canon: '军马八千，岁毙一成，补以互市。',
        rumor: '马籍虚报三成，空额之粮入私仓。',
    },
    {
        id: 'junxie',
        title: '军械',
        category: '军务',
        canon: '弓六千张，箭二十万，甲四千副。',
        rumor: '甲多朽，箭镞卷。库吏以旧器充新，余者售于随军商。',
    },
    {
        id: 'liangce',
        title: '粮册',
        category: '军务',
        canon: '日食一升，万人日需百石，月计三千石。',
        rumor: '一日两记，晨册与暮册不合，差四百石。',
    },
    {
        id: 'yangong',
        title: '验功',
        category: '军务',
        canon: '斩首验左耳，三人同验，乃入册。',
        rumor: '耳可买。白草堡一带，一耳值钱二十文。',
    },
    {
        id: 'xudian',
        title: '恤典',
        category: '建制',
        canon: '阵殁者恤绢百匹，免其家三年赋。',
        rumor: '恤绢只发七成，余者折钱，钱又折半。',
    },
    {
        id: 'qihao',
        title: '旗号',
        category: '军务',
        canon: '将旗黑，营旗赤，夜以火代。',
        rumor: '合围之日将旗误举，两营自相攻，死者不录。',
    },
    {
        id: 'yuegong',
        title: '乐工',
        category: '掌故',
        canon: '军有乐工十二，吹角为号。',
        rumor: '乐工随将于帐中。号角之数，随其喜怒。',
    },
    {
        id: 'yiguan',
        title: '医官',
        category: '建制',
        canon: '医官四员，药自京领，月验一次。',
        rumor: '药多陈腐，重伤者十不存三。医官所录，死者记作「送还」。',
    },
    {
        id: 'suijunshang',
        title: '随军商',
        category: '掌故',
        canon: '商贾随军，鬻盐布，官抽其半。',
        rumor: '盐中掺沙，布以纸衬。官抽其半，商亦得其半。',
    },
    {
        id: 'fukou',
        title: '俘口',
        category: '建制',
        canon: '俘四千，壮者役，老者遣，幼者收养。',
        rumor: '俘口之数虚，实不及半。所遣者多死于道。',
    },
    {
        id: 'shishu',
        title: '誓书',
        category: '掌故',
        canon: '出师之日，将士誓于旗下，书血为证。',
        rumor: '誓书由书手代书，血取于彘。',
    },
    {
        id: 'xiwen',
        title: '檄文',
        category: '掌故',
        canon: '檄告朔北，数狼胥十罪，词严。',
        rumor: '檄文三易其稿：初稿言和，中稿言守，末稿言战。',
    },
    {
        id: 'beiming',
        title: '碑铭',
        category: '掌故',
        canon: '碑铭「朔北定」，碑阴刻阵亡四千一百二十二人。',
        rumor: '碑阴之数较册少四百。刻工言，石面不够。',
    },
    {
        id: 'kanyan',
        title: '勘验',
        category: '建制',
        canon: '战罢勘验，由军府、监军、史官三处会同。',
        rumor: '勘验常缺监军。史官一人，签三处之名。',
    },
    {
        id: 'heishui',
        title: '黑水',
        category: '地名',
        canon: '黑水出朔北，秋涨，桥三毁三修。',
        rumor: '上游有堰，堰成于战前。不是天灾。',
    },
    {
        id: 'langxu',
        title: '狼胥部',
        category: '地名',
        canon: '游牧于朔北之北，以掠为生，屡降屡叛。',
        rumor: '去年请市，不许。掠边之举，始于饥。',
    },
    {
        id: 'shuobei',
        title: '朔北镇',
        category: '地名',
        canon: '承平十四年置，辖堡十二，兵一万二千。',
        rumor: '镇治三迁，皆因水。迁治之费，出于军饷。',
    },
    {
        id: 'hequ',
        title: '河渠志',
        category: '建制',
        canon: '朔北河渠七，灌田千顷，岁修以民夫。',
        rumor: '渠成三年而废。废处皆屯田：修渠之名，圈地之实。',
    },
    {
        id: 'huoqi',
        title: '火器图',
        category: '军务',
        canon: '军有火器三百具，火药岁领千斤，专守堡。',
        rumor: '试放十具，炸三具。库中火药，一半是沙。',
    },
    {
        id: 'xingye',
        title: '星野考',
        category: '掌故',
        canon: '朔北属毕宿，分野在燕，占候以北斗。',
        rumor: '占候官报星吉。同一夜，他将见彗。两纸并存，取吉者入册。',
    },
    {
        id: 'gongfu',
        title: '贡赋表',
        category: '建制',
        canon: '朔北岁贡马二百、皮千张，折绢输京。',
        rumor: '贡马选其良，余者入私厩。皮张以旧充新，旧皮染而漆之。',
    },
    {
        id: 'xingming',
        title: '刑名志',
        category: '建制',
        canon: '军中刑三：杖、黥、斩，皆须军符。',
        rumor: '先斩后奏者三。符，事后补。补符之日期，写在前一日。',
    },
    {
        id: 'xuanju',
        title: '选举志',
        category: '建制',
        canon: '将校拔于行伍，三年一考，凭功次。',
        rumor: '考簿有「恩荫」一栏，填者十七人。功次一栏，空白者九。',
    },
    {
        id: 'yiwen',
        title: '艺文志',
        category: '掌故',
        canon: '朔北所录诗文四十卷，多出幕府。',
        rumor: '四十卷中，三十卷同一人笔。代人立言，也算一门差事。',
    },
    {
        id: 'fangji',
        title: '方技传',
        category: '人物',
        canon: '方技之士三：医、工、卜，皆隶军府。',
        rumor: '卜者言吉则赏，言凶则逐。三年逐九人，皆言凶者。',
    },
    {
        id: 'lienv',
        title: '列女传',
        category: '人物',
        canon: '朔北列女二十三人，皆守节殉难者。',
        rumor: '二十三人中，半是阵亡者之妻。改嫁者不录，故其数只增不减。',
    },
    {
        id: 'xunli',
        title: '循吏传',
        category: '人物',
        canon: '循吏六人，皆以劝农修堡称。',
        rumor: '六人皆将府姻亲。劝农之田，实为军屯；修堡之役，用戍卒。',
    },
    {
        id: 'kuli',
        title: '酷吏传',
        category: '人物',
        canon: '酷吏二人，以严治堡，盗息。',
        rumor: '盗息，是盗入了军中。名册上一千，多出三百。',
    },
    {
        id: 'youxia',
        title: '游侠传',
        category: '人物',
        canon: '游侠五人，皆以剑闻，尝助官捕盗。',
        rumor: '五人后皆为将府所杀，罪名「聚众」。所聚者，捕盗之旧部。',
    },
    {
        id: 'huozhi',
        title: '货殖志',
        category: '建制',
        canon: '朔北互市三，岁入绢八千匹。',
        rumor: '市税不入军府，入「将府公使」一库。库无籍，只凭手记。',
    },
    {
        id: 'dili',
        title: '地理志',
        category: '地名',
        canon: '朔北三面山，一面临水，隘口四。',
        rumor: '隘口图上只画三。北面小路不载——那条路，走得过马。',
    },
    {
        id: 'gouxu',
        title: '沟洫志',
        category: '地名',
        canon: '沟洫之制，以水限马，深五尺。',
        rumor: '壕深只三尺。上报五尺，余二尺之工料，入了私账。',
    },
    {
        id: 'lvli',
        title: '律历志',
        category: '建制',
        canon: '军历依京历，朔望有差则改。',
        rumor: '出兵之日，历官改朔一日，以便「吉」。改历之权，在将府。',
    },
    {
        id: 'li',
        title: '礼志',
        category: '掌故',
        canon: '出师有礼：告庙、祭旗、犒军。',
        rumor: '告庙之牲，用的是病牛。祭毕，牛入厨，将府当晚食之。',
    },
    {
        id: 'yue',
        title: '乐志',
        category: '掌故',
        canon: '军乐有角、鼓、铙，各若干。',
        rumor: '凯歌之作，成于班师之后。词先有，事后补——补得恰如其分。',
    },
    {
        id: 'yufu',
        title: '舆服志',
        category: '掌故',
        canon: '将以下，服色有等，甲以铁，缨以赤。',
        rumor: '甲色新漆，漆下多旧铁。缨赤，为掩血迹；洗不净的，染深一分。',
    },
    {
        id: 'shihuo',
        title: '食货志',
        category: '建制',
        canon: '朔北岁入粟二十万石，出十七万。',
        rumor: '出入之册不平，余三万石不知所在。三任转输使，皆因此去职。',
    },
    {
        id: 'bing',
        title: '兵志',
        category: '军务',
        canon: '朔北兵一万二千，骑三千，步九千。',
        rumor: '名册一万二千，实数八千。余者食空饷，谓之「虚伍」。',
    },
    {
        id: 'xingfa',
        title: '刑法志',
        category: '建制',
        canon: '军法：失期者斩，盗军资者斩。',
        rumor: '失期三人，皆输赎，赎钱入犒军。斩者一人，是替死者，名不入册。',
    },
    {
        id: 'baiguan',
        title: '百官志',
        category: '建制',
        canon: '镇置将军一、副将二、长史一、参军四。',
        rumor: '参军四员，二员不到镇。俸，照领，领了七年。',
    },
    {
        id: 'houfei',
        title: '后妃传',
        category: '人物',
        canon: '朔北无后妃，唯将府有内眷。',
        rumor: '将府内眷十二人，名在「杂役」册。册上无姓，只记籍贯。',
    },
    {
        id: 'zongshi',
        title: '宗室传',
        category: '人物',
        canon: '宗室遥领朔北者一，不赴镇。',
        rumor: '遥领者岁取镇饷三千石，谓之「汤沐」。镇中无一人见其面。',
    },
    {
        id: 'siyi',
        title: '四夷传',
        category: '地名',
        canon: '四夷在朔北者三：狼胥、乌孙、白狄。',
        rumor: '白狄已内附，册上仍列「夷」。留一个「夷」字，好请一份饷。',
    },
    {
        id: 'ningxing',
        title: '佞幸传',
        category: '人物',
        canon: '将府幸臣二，掌书札。',
        rumor: '书札出二人手，将印亦二人代钤。钤印之时，无人在侧。',
    },
    {
        id: 'huaji',
        title: '滑稽传',
        category: '掌故',
        canon: '军中有优人二，能言，善谑。',
        rumor: '优人因谑及粮册，杖二十，逐。行前一夜，粮册少了一页。',
    },
    {
        id: 'rizhe',
        title: '日者传',
        category: '掌故',
        canon: '日者三人，占出兵之吉。',
        rumor: '三人各占一日。三日皆吉。吉日太多，出兵之日仍是随便挑的。',
    },
    {
        id: 'guice',
        title: '龟策传',
        category: '掌故',
        canon: '军有龟一、蓍一，大事卜之。',
        rumor: '卜得「不利」，再卜，得「吉」。蓍草换了一把，龟仍是那只。',
    },
];
/**
 * 待校勘占位：本版六十条正文已齐，此表留空；机制仍保留，
 * 日后要加新条目又来不及写双版本时，往这里丢一条即可。
 */
exports.PENDING_SEEDS = [];
  };
  __mods["core/name.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SKIPPED_NAME = exports.DEFAULT_NAMES = exports.NAME_MAX = exports.NAME_MIN = void 0;
exports.pickDefaultName = pickDefaultName;
exports.resolveName = resolveName;
exports.skipName = skipName;
exports.isNameValid = isNameValid;
/**
 * A-10 玩家姓名落款：2–6 字，空输入走默认库，越界截断，可跳过。
 * 姓名随局写入长图落款，不上传、不入史库正文。
 */
exports.NAME_MIN = 2;
exports.NAME_MAX = 6;
exports.DEFAULT_NAMES = [
    '沈砚',
    '陆迟',
    '程无咎',
    '辛则',
    '裴知白',
    '苏泠',
    '卫不疑',
    '何晏如',
    '郑小楼',
    '白十三',
];
exports.SKIPPED_NAME = '佚名';
function pickDefaultName(rng) {
    var _a;
    const idx = Math.floor(rng() * exports.DEFAULT_NAMES.length);
    return (_a = exports.DEFAULT_NAMES[Math.min(idx, exports.DEFAULT_NAMES.length - 1)]) !== null && _a !== void 0 ? _a : exports.DEFAULT_NAMES[0];
}
/** 去空白、按字数截断；不成名（0–1 字）走默认库 */
function resolveName(raw, rng) {
    const cleaned = raw.replace(/\s+/g, '');
    if (cleaned.length === 0) {
        return { name: pickDefaultName(rng), source: 'default' };
    }
    if (cleaned.length < exports.NAME_MIN) {
        return { name: pickDefaultName(rng), source: 'default' };
    }
    const name = Array.from(cleaned).slice(0, exports.NAME_MAX).join('');
    return { name, source: 'input' };
}
function skipName() {
    return { name: exports.SKIPPED_NAME, source: 'skipped' };
}
function isNameValid(name) {
    const n = Array.from(name).length;
    return n >= exports.NAME_MIN && n <= exports.NAME_MAX;
}
  };
  __mods["core/cards.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CARD_COUNT = exports.CARD_POOL = void 0;
exports.mulberry32 = mulberry32;
exports.shuffle = shuffle;
exports.drawThree = drawThree;
exports.countRumorCards = countRumorCards;
exports.CARD_POOL = [
    {
        id: 'c01',
        title: '换过的衣裳',
        text: '夜里有人说，段副将的尸首换过一身衣裳。',
        type: 'rumor',
        codexId: 'duanchengye',
    },
    {
        id: 'c02',
        title: '三层钉',
        text: '辎重车里有一只空棺，钉了三层。',
        type: 'rumor',
        codexId: null,
    },
    {
        id: 'c03',
        title: '会说我们话的孩子',
        text: '俘口里有个孩子，会说我们的话，说得比我们还软。',
        type: 'rumor',
        codexId: 'fukou',
    },
    {
        id: 'c04',
        title: '帐中算盘',
        text: '将军帐中夜夜有算盘声，值夜的人说，从没见灯。',
        type: 'rumor',
        codexId: 'peizhi',
    },
    {
        id: 'c05',
        title: '洗过的旗',
        text: '铁门谷里捡到一面我们的旗，洗得很干净。',
        type: 'rumor',
        codexId: 'tiemengu',
    },
    {
        id: 'c06',
        title: '未填的恤单',
        text: '医官的药箱底压着一叠恤单，名字都没填。',
        type: 'rumor',
        codexId: 'yiguan',
    },
    {
        id: 'c07',
        title: '井底两块印',
        text: '白草堡的井里捞上来两块印，字被人磨掉了。',
        type: 'rumor',
        codexId: 'baicaobao',
    },
    {
        id: 'c08',
        title: '烧了一夜的册子',
        text: '班师前夜，有人烧了一整屋的册子，烧到天亮。',
        type: 'rumor',
        codexId: 'liangce',
    },
    {
        id: 'c09',
        title: '旧档·雪',
        text: '军府旧档：承平二十二年，朔北大雪，马死三千。',
        type: 'annex',
        codexId: 'mazheng',
    },
    {
        id: 'c10',
        title: '旧档·请市',
        text: '军府旧档：二十四年，狼胥请市，议未决。',
        type: 'annex',
        codexId: 'langxu',
    },
    {
        id: 'c11',
        title: '旧档·堰',
        text: '军府旧档：二十五年，黑水堰成，工费出于军饷。',
        type: 'annex',
        codexId: 'heishui',
    },
    {
        id: 'c12',
        title: '旧档·置史官',
        text: '军府旧档：二十六年，置史官一员，例给笔墨。',
        type: 'annex',
        codexId: 'shiguan',
    },
];
exports.CARD_COUNT = exports.CARD_POOL.length;
/** mulberry32：给切片与测试一个可复现的随机源 */
function mulberry32(seed) {
    let a = seed >>> 0;
    return () => {
        a = (a + 0x6d2b79f5) >>> 0;
        let t = a;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}
/** 洗牌：Fisher–Yates，随机源可注入 */
function shuffle(items, rng) {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = arr[i];
        arr[i] = arr[j];
        arr[j] = tmp;
    }
    return arr;
}
/**
 * 三选一：必含且只含 1 张传闻，另两张从附卷里取。
 * 不按「先随便抽三张、再补一张传闻」来做——那样一本 12 张的池，
 * 三角里常出现两三张传闻，传闻扣分就会被抽牌运气左右。
 */
function drawThree(rng, pool = exports.CARD_POOL) {
    const rumors = pool.filter((c) => c.type === 'rumor');
    const annex = pool.filter((c) => c.type !== 'rumor');
    if (rumors.length === 0)
        throw new Error('卡池里没有传闻卡');
    if (annex.length < 2)
        throw new Error('附卷不足两张，凑不成三选一');
    const rumorPick = rumors[Math.floor(rng() * rumors.length)];
    const two = shuffle(annex, rng).slice(0, 2);
    return shuffle([rumorPick, ...two], rng);
}
function countRumorCards(cards) {
    return cards.filter((c) => c.type === 'rumor').length;
}
  };
  __mods["core/layout.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHORT_SPEC = exports.LONG_SPEC = void 0;
exports.wrapByWidth = wrapByWidth;
exports.layoutSheet = layoutSheet;
/** 不许出现在行首的字符 */
const NO_START = new Set(Array.from('，。、；：？！）」』】〉》·,.;:?!)]}%‰'));
/** 不许留在行末的字符 */
const NO_END = new Set(Array.from('（「『【〈《([{“‘'));
function wrapByWidth(measure, text, fontSize, maxWidth) {
    const chars = Array.from(text);
    const lines = [];
    let line = '';
    let i = 0;
    while (i < chars.length) {
        const ch = chars[i];
        const next = line + ch;
        if (measure(next, fontSize) <= maxWidth || line === '') {
            line = next;
            i += 1;
            continue;
        }
        // 放不下：句读随前一字挂在行末（悬挂缩进），开引号则不留在行末
        const follow = chars[i];
        if (NO_START.has(follow)) {
            line += follow;
            i += 1;
            lines.push(line);
            line = '';
            continue;
        }
        let carry = '';
        const last = Array.from(line).pop();
        if (last !== undefined && NO_END.has(last)) {
            carry = last;
            line = Array.from(line).slice(0, -1).join('');
        }
        lines.push(line);
        line = carry;
    }
    if (line !== '')
        lines.push(line);
    return lines.length > 0 ? lines : [''];
}
exports.LONG_SPEC = {
    width: 750,
    height: 2000,
    pad: 56,
    eraSize: 18,
    titleSize: 48,
    titleGap: 14,
    ruleGap: 28,
    rowTitleSize: 21,
    metaSize: 15,
    textSize: 17,
    textLh: 27,
    textWidth: 614,
    minRowH: 78,
    maxTextLines: 3,
    barsLabelSize: 16,
    barTrackW: 452,
    barH: 10,
    barRowH: 38,
    scoreValueSize: 58,
    scoreTierSize: 22,
    sealSize: 108,
    closingSize: 19,
    closingLh: 31,
    signSize: 20,
    sectionGap: 30,
};
exports.SHORT_SPEC = {
    width: 750,
    height: 1334,
    pad: 34,
    eraSize: 14,
    titleSize: 36,
    titleGap: 10,
    ruleGap: 20,
    rowTitleSize: 17,
    metaSize: 12,
    textSize: 15,
    textLh: 20,
    textWidth: 560,
    minRowH: 54,
    maxTextLines: 1,
    barsLabelSize: 14,
    barTrackW: 380,
    barH: 7,
    barRowH: 24,
    scoreValueSize: 42,
    scoreTierSize: 17,
    sealSize: 72,
    closingSize: 14,
    closingLh: 20,
    signSize: 15,
    sectionGap: 12,
};
function alignRight(run) {
    return { ...run, align: 'right' };
}
function layoutSheet(page, measure, spec = exports.LONG_SPEC) {
    const { width, height, pad } = spec;
    const leftX = pad;
    const rightX = width - pad;
    const eraRun = {
        text: `${page.era} · ${page.campaign}`,
        x: leftX,
        y: pad + spec.eraSize,
        fontSize: spec.eraSize,
        align: 'left',
    };
    const titleRun = {
        text: page.title,
        x: leftX,
        y: eraRun.y + spec.titleGap + spec.titleSize,
        fontSize: spec.titleSize,
        align: 'left',
    };
    const ruleY = titleRun.y + spec.ruleGap;
    // 落款贴底，其余块从 ruleY 往下排
    const signY = height - pad - spec.signSize;
    const signH = spec.signSize;
    const rows = [];
    let rowTextBottom = ruleY + 18;
    for (const line of page.lines) {
        const text = line.blank ? '—— 未录 ——' : line.text;
        const lines = wrapByWidth(measure, text, spec.textSize, spec.textWidth).slice(0, spec.maxTextLines);
        const h = Math.max(spec.minRowH, spec.rowTitleSize + 6 + lines.length * spec.textLh + 12);
        rows.push({
            no: line.no,
            y: 0,
            h,
            numeral: line.numeral,
            title: line.title,
            meta: line.sourceLabel,
            lines,
            blank: line.blank,
            titleRun: {
                text: `${line.numeral}　${line.title}`,
                x: leftX,
                y: 0,
                fontSize: spec.rowTitleSize,
                align: 'left',
            },
            metaRun: alignRight({
                text: line.sourceLabel,
                x: rightX,
                y: 0,
                fontSize: spec.metaSize,
            }),
            textRuns: lines.map((t) => ({
                text: t,
                x: leftX,
                y: 0,
                fontSize: spec.textSize,
                align: 'left',
            })),
        });
    }
    const rowsTotal = rows.reduce((a, r) => a + r.h, 0);
    const barsTitleH = spec.barsLabelSize + 22;
    const barsH = barsTitleH + spec.barsLabelSize + 6 + 4 * spec.barRowH;
    const scoreH = Math.max(spec.scoreValueSize, spec.sealSize) + 24;
    const closingH = spec.closingLh + 2 * spec.closingLh;
    const fixed = barsH + scoreH + closingH + spec.sectionGap * 3;
    const blockTop = ruleY + 18;
    const blockBottom = signY - spec.sectionGap * 2;
    const available = blockBottom - blockTop - fixed - rowsTotal;
    const gaps = rows.length > 1 ? rows.length - 1 : 1;
    const gap = Math.max(6, Math.min(34, Math.floor(available / gaps)));
    let y = blockTop;
    for (const row of rows) {
        row.y = y;
        row.titleRun.y = y + spec.rowTitleSize;
        row.metaRun.y = y + spec.metaSize;
        row.textRuns.forEach((run, idx) => {
            run.y = y + spec.rowTitleSize + 6 + spec.textLh * (idx + 1) - (spec.textLh - spec.textSize);
        });
        y += row.h + gap;
    }
    rowTextBottom = y - gap;
    const barsTitle = {
        text: '四维',
        x: leftX,
        y: rowTextBottom + spec.sectionGap + spec.barsLabelSize,
        fontSize: spec.barsLabelSize + 2,
        align: 'left',
    };
    const bars = page.dimensions.map((d, i) => {
        const trackY = barsTitle.y + 22 + i * spec.barRowH;
        return {
            label: d.label,
            valueText: `${d.value.toFixed(1)}`,
            trackW: spec.barTrackW,
            fillW: Math.round((spec.barTrackW * d.value) / 100),
            y: trackY,
            labelRun: { text: d.label, x: leftX, y: trackY + 4, fontSize: spec.barsLabelSize, align: 'left' },
            valueRun: alignRight({
                text: `${d.value.toFixed(1)}`,
                x: rightX,
                y: trackY + 4,
                fontSize: spec.barsLabelSize,
            }),
        };
    });
    const barsBottom = barsTitle.y + 22 + 4 * spec.barRowH;
    const scoreTop = barsBottom + spec.sectionGap;
    const scoreValueBaseline = scoreTop + spec.scoreValueSize;
    const scoreText = page.score.value.toFixed(2).replace(/\.?0+$/, '');
    const scoreValue = {
        text: scoreText,
        x: leftX,
        y: scoreValueBaseline,
        fontSize: spec.scoreValueSize,
        align: 'left',
    };
    // 档位与注脚跟在证分后面，位置按实测字宽推，不写死倍数——否则「63.75」会把「颂」压住
    const scoreWidth = measure(scoreText, spec.scoreValueSize);
    const sideX = leftX + scoreWidth + 18;
    const tierRun = {
        text: page.tierLabel,
        x: sideX,
        y: scoreValueBaseline - 6,
        fontSize: spec.scoreTierSize,
        align: 'left',
    };
    const scoreNote = {
        text: `传闻 ${page.counts.rumor} 条　底分 ${page.score.base.toFixed(2).replace(/\.?0+$/, '')}`,
        x: sideX,
        y: scoreValueBaseline + 22,
        fontSize: spec.metaSize,
        align: 'left',
    };
    const seal = {
        x: rightX - spec.sealSize,
        y: scoreTop + 4,
        w: spec.sealSize,
        h: spec.sealSize,
        text: page.seal.seal.text,
        slantMark: page.seal.slantMark,
    };
    const closingTop = scoreTop + scoreH + spec.sectionGap;
    const closingLabel = {
        text: '未尽之言',
        x: leftX,
        y: closingTop + spec.closingSize,
        fontSize: spec.closingSize,
        align: 'left',
    };
    const closingText = wrapByWidth(measure, page.closing, spec.closingSize, spec.textWidth);
    const closingLines = closingText.map((t, idx) => ({
        text: t,
        x: leftX,
        y: closingLabel.y + spec.closingLh * (idx + 1),
        fontSize: spec.closingSize,
        align: 'left',
    }));
    const nameRun = {
        text: `史官　${page.signature.name}　谨录`,
        x: leftX,
        y: signY + spec.signSize,
        fontSize: spec.signSize,
        align: 'left',
    };
    const dateRun = {
        text: `${page.era}十一月`,
        x: rightX,
        y: signY + spec.signSize,
        fontSize: spec.metaSize,
        align: 'right',
    };
    // 未尽之言与落款之间的余白：把一半余量分给未尽之言，让它离落款近些，
    // 免得整页的空白全堆在页脚，像排坏的公文。
    const closingBottomRaw = closingLines.length > 0
        ? closingLines[closingLines.length - 1].y + 6
        : closingLabel.y;
    const slack = signY - 30 - closingBottomRaw;
    const shift = Math.max(0, Math.min(84, Math.round(slack / 2)));
    closingLabel.y += shift;
    for (const line of closingLines)
        line.y += shift;
    const closingBottom = closingLines.length > 0
        ? closingLines[closingLines.length - 1].y + 6
        : closingLabel.y;
    return {
        spec,
        rows,
        bars,
        barsTitle,
        scoreValue,
        tierRun,
        scoreNote,
        seal,
        closingLabel,
        closingLines,
        signature: { y: signY, nameRun, dateRun },
        ruleY,
        contentBottom: signY + signH,
        overflow: closingBottom > signY - 4 || gap < 3,
    };
}
  };
  __mods["render/sheet.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHORT_SPEC = exports.LONG_SPEC = exports.THEME = exports.FONT = void 0;
exports.readyFonts = readyFonts;
exports.fontStack = fontStack;
exports.makeMeasure = makeMeasure;
exports.drawSheet = drawSheet;
/**
 * 史书页绘制层（引擎无关）：只读 layout.ts 算好的坐标，不自己算版式。
 * 浏览器切片与抖音小游戏共用这一份；Cocos 版按同一份坐标画（见 cocos-adapter.ts）。
 *
 * 这里不碰 document：字体就绪的判断交给调用方（浏览器用 readyFonts，小游戏用 tt.loadFont
 * 拿到 family 再传进来），量宽只依赖 ctx.measureText。
 */
const layout_ts_1 = __req("core/layout.js");
Object.defineProperty(exports, "LONG_SPEC", { enumerable: true, get: function () { return layout_ts_1.LONG_SPEC; } });
Object.defineProperty(exports, "SHORT_SPEC", { enumerable: true, get: function () { return layout_ts_1.SHORT_SPEC; } });
const theme_ts_1 = __req("render/theme.js");
Object.defineProperty(exports, "FONT", { enumerable: true, get: function () { return theme_ts_1.FONT; } });
Object.defineProperty(exports, "THEME", { enumerable: true, get: function () { return theme_ts_1.THEME; } });
/** 浏览器专用：等子集字体就绪再画，字体没到位时量宽会按回退字体算 */
async function readyFonts() {
    var _a;
    const doc = globalThis.document;
    if (!((_a = doc === null || doc === void 0 ? void 0 : doc.fonts) === null || _a === void 0 ? void 0 : _a.load))
        return;
    try {
        await Promise.all([
            doc.fonts.load(`40px "ShuobeiKai"`, '史书证阙疑'),
            doc.fonts.load(`600 40px "ShuobeiKai"`, '史书证阙疑'),
        ]);
        await doc.fonts.ready;
    }
    catch {
        /* 字体加载失败就走回退字族，不挡出图 */
    }
}
/** 字体族可换：小游戏里 `tt.loadFont` 返回的 family 直接顶上来 */
function fontStack(family) {
    if (!family)
        return theme_ts_1.FONT;
    return `"${family}", "Songti SC", "Source Han Serif SC", "SimSun", serif`;
}
function makeMeasure(ctx, family) {
    const stack = fontStack(family);
    return (text, size) => {
        ctx.font = `${size}px ${stack}`;
        return ctx.measureText(text).width;
    };
}
function setFont(ctx, size, family, weight = '400') {
    ctx.font = `${weight} ${size}px ${fontStack(family)}`;
}
function drawRun(ctx, run, color, family) {
    setFont(ctx, run.fontSize, family);
    ctx.fillStyle = color;
    ctx.textAlign = run.align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(run.text, run.x, run.y);
    ctx.textAlign = 'left';
}
function drawRule(ctx, y, x1, x2, alpha = 1) {
    ctx.strokeStyle = theme_ts_1.THEME.rule;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x1, y + 0.5);
    ctx.lineTo(x2, y + 0.5);
    ctx.stroke();
    ctx.globalAlpha = 1;
}
function drawSeal(ctx, seal, family) {
    const { x, y, w, h } = seal;
    ctx.save();
    ctx.strokeStyle = theme_ts_1.THEME.seal;
    ctx.fillStyle = theme_ts_1.THEME.seal;
    ctx.globalAlpha = 0.92;
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 1.5, y + 1.5, w - 3, h - 3);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 6, y + 6, w - 12, h - 12);
    const chars = Array.from(seal.text);
    const cell = (h - 32) / chars.length;
    const fs = Math.min(w - 26, cell - 8);
    setFont(ctx, fs, family, '600');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    chars.forEach((ch, i) => {
        ctx.fillText(ch, x + w / 2, y + 16 + cell * (i + 0.5));
    });
    if (seal.slantMark) {
        ctx.beginPath();
        ctx.arc(x + w - 13, y + 13, 4.2, 0, Math.PI * 2);
        ctx.fill();
    }
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
}
function drawSheet(ctx, page, spec = layout_ts_1.LONG_SPEC, opts = {}) {
    var _a;
    const family = (_a = opts.family) !== null && _a !== void 0 ? _a : null;
    const layout = (0, layout_ts_1.layoutSheet)(page, makeMeasure(ctx, family), spec);
    const { width, height, pad } = spec;
    ctx.fillStyle = theme_ts_1.THEME.paper;
    ctx.fillRect(0, 0, width, height);
    // 纸边：一圈极淡的内框，长图更像一页纸而不是截图
    ctx.strokeStyle = theme_ts_1.THEME.paperEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(18.5, 18.5, width - 37, height - 37);
    drawRun(ctx, {
        text: page.era + ' · ' + page.campaign,
        x: pad,
        y: pad + spec.eraSize,
        fontSize: spec.eraSize,
        align: 'left',
    }, theme_ts_1.THEME.inkSoft, family);
    drawRun(ctx, {
        text: page.title,
        x: pad,
        y: pad + spec.eraSize + spec.titleGap + spec.titleSize,
        fontSize: spec.titleSize,
        align: 'left',
    }, theme_ts_1.THEME.ink, family);
    drawRule(ctx, layout.ruleY, pad, width - pad);
    // 12 行记事
    for (const row of layout.rows) {
        drawRun(ctx, row.titleRun, theme_ts_1.THEME.ink, family);
        if (row.blank) {
            drawRun(ctx, { ...row.metaRun, text: '阙如' }, theme_ts_1.THEME.inkFaint, family);
            drawRun(ctx, row.textRuns[0], theme_ts_1.THEME.inkFaint, family);
            continue;
        }
        const isRumor = row.meta.startsWith('传闻');
        drawRun(ctx, row.metaRun, isRumor ? theme_ts_1.THEME.seal : theme_ts_1.THEME.inkSoft, family);
        for (const t of row.textRuns)
            drawRun(ctx, t, isRumor ? theme_ts_1.THEME.inkSoft : theme_ts_1.THEME.ink, family);
    }
    drawRule(ctx, layout.rows.length ? layout.rows[layout.rows.length - 1].y + layout.rows[layout.rows.length - 1].h + 6 : layout.ruleY + 20, pad, width - pad, 0.7);
    // 四维
    drawRun(ctx, layout.barsTitle, theme_ts_1.THEME.inkSoft, family);
    for (const bar of layout.bars) {
        drawRun(ctx, bar.labelRun, theme_ts_1.THEME.inkSoft, family);
        drawRun(ctx, bar.valueRun, theme_ts_1.THEME.inkSoft, family);
        ctx.fillStyle = theme_ts_1.THEME.track;
        ctx.fillRect(pad + 62, bar.y, bar.trackW, spec.barH);
        ctx.fillStyle = theme_ts_1.THEME.fill;
        ctx.fillRect(pad + 62, bar.y, bar.fillW, spec.barH);
    }
    // 证分 + 印
    drawRun(ctx, layout.scoreValue, theme_ts_1.THEME.ink, family);
    drawRun(ctx, layout.tierRun, theme_ts_1.THEME.inkSoft, family);
    drawRun(ctx, layout.scoreNote, theme_ts_1.THEME.inkFaint, family);
    drawSeal(ctx, layout.seal, family);
    // 未尽之言
    drawRun(ctx, layout.closingLabel, theme_ts_1.THEME.inkSoft, family);
    for (const line of layout.closingLines)
        drawRun(ctx, line, theme_ts_1.THEME.ink, family);
    // 公式脚注（给外人看的透明度：这分数怎么来的）
    if (opts.footnote !== false) {
        setFont(ctx, spec.metaSize - 1, family);
        ctx.fillStyle = theme_ts_1.THEME.inkFaint;
        ctx.textAlign = 'right';
        ctx.fillText(`证 = (Σ格分 / 24) × 100 － 5 × 传闻 ${page.counts.rumor}　·　格分 ${page.score.sum} / 24`, width - pad, layout.signature.y - 30);
        ctx.textAlign = 'left';
    }
    drawRule(ctx, layout.signature.y - 12, pad, width - pad, 0.8);
    drawRun(ctx, layout.signature.nameRun, theme_ts_1.THEME.ink, family);
    drawRun(ctx, layout.signature.dateRun, theme_ts_1.THEME.inkSoft, family);
    return layout;
}
  };
  __mods["render/theme.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.THEME = exports.FONT_METRICS = exports.FONT = void 0;
/** 史书页的字体栈与墨色：HTML 版、节点对照版共用一份，免得两边调色跑偏。 */
exports.FONT = '"ShuobeiKai", "Songti SC", "Source Han Serif SC", "Noto Serif SC", "SimSun", serif';
/**
 * 字体纵向度量，取自字源 simkai.ttf（unitsPerEm 256 / hhea 220,−36 / lineGap 36）。
 * 引擎里 Label 只能按 TOP/CENTER/BOTTOM 对齐，没有 BASELINE 对齐这一项
 * （Cocos 3.8 文档：Vertical Align 只有 TOP、CENTER、BOTTOM），
 * 所以节点框要自己按 ascent 摆：框顶 = 基线 + ascentPx，框底 = 框顶 − 行高。
 * 若真机上目视发现整体偏零点几字，只校 ascentRatio 这一个常数。
 */
exports.FONT_METRICS = {
    unitsPerEm: 256,
    ascender: 220,
    descender: -36,
    lineGap: 36,
    ascentRatio: 220 / 256,
    descentRatio: 36 / 256,
};
exports.THEME = {
    paper: '#f5f0e4',
    paperEdge: '#e7ddc8',
    ink: '#221f1a',
    inkSoft: '#6d6355',
    inkFaint: '#9a8f7d',
    rule: '#c8bda4',
    seal: '#a8322a',
    track: '#ddd2ba',
    fill: '#3c362c',
};
  };
  __mods["platform/share.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SHARE_EVENTS = void 0;
exports.createArchiveShare = createArchiveShare;
exports.SHARE_EVENTS = {
    exposure: 'archive_exposure',
    save: 'archive_save',
    share: 'archive_share',
};
function baseProps(page) {
    return {
        score: page.score.value,
        tier: page.tier,
        rumors: page.counts.rumor,
        dual: page.counts.dual,
        name_source: page.signature.source,
    };
}
function createArchiveShare(host) {
    return {
        expose(page) {
            host.track(exports.SHARE_EVENTS.exposure, baseProps(page));
        },
        async save(page, png) {
            const result = await host.saveImageToAlbum(png);
            host.track(exports.SHARE_EVENTS.save, { ...baseProps(page), result });
            return result;
        },
        async share(page, png) {
            const result = await host.shareAppMessage({
                title: `我的朔北战纪：证 ${page.score.value} · ${page.tierLabel}`,
                desc: `十二格记事，${page.counts.dual} 处双源相证。${page.closing}`,
                image: png,
            });
            host.track(exports.SHARE_EVENTS.share, { ...baseProps(page), result });
            return result;
        },
    };
}
  };
  __mods["platform/tt-host.js"] = function (module, exports, __req) {
"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createTtCanvasHost = createTtCanvasHost;
exports.createTtHost = createTtHost;
function createTtCanvasHost(tt, canvas, opts = {}) {
    let tempPath = null;
    function temp() {
        var _a;
        if (tempPath)
            return tempPath;
        if (!canvas.toTempFilePathSync)
            return null;
        try {
            tempPath = canvas.toTempFilePathSync({ fileType: 'png', ...((_a = opts.region) !== null && _a !== void 0 ? _a : {}) });
        }
        catch {
            tempPath = null;
        }
        return tempPath;
    }
    return {
        async saveImageToAlbum() {
            const filePath = temp();
            if (!filePath)
                return 'fail';
            return new Promise((resolve) => {
                tt.saveImageToPhotosAlbum({
                    filePath,
                    success: () => resolve('ok'),
                    fail: (err) => resolve(isAuthDenied(err) ? 'denied' : 'fail'),
                });
            });
        },
        async shareAppMessage(payload) {
            var _a;
            // 分享卡片用画布临时图；payload.image 是 HTML 侧的 PNG 字节，小游戏里不走它
            const imageUrl = (_a = temp()) !== null && _a !== void 0 ? _a : undefined;
            return new Promise((resolve) => {
                var _a, _b;
                tt.shareAppMessage({
                    title: (_a = opts.title) !== null && _a !== void 0 ? _a : payload.title,
                    desc: (_b = opts.desc) !== null && _b !== void 0 ? _b : payload.desc,
                    imageUrl,
                    success: () => resolve('ok'),
                    fail: (err) => {
                        void err;
                        resolve('cancel');
                    },
                });
            });
        },
        track(event, props) {
            var _a;
            (_a = tt.reportAnalytics) === null || _a === void 0 ? void 0 : _a.call(tt, event, props);
        },
    };
}
function isAuthDenied(err) {
    var _a;
    if (!err)
        return false;
    const msg = ((_a = err.errMsg) !== null && _a !== void 0 ? _a : '').toLowerCase();
    return (msg.includes('auth deny') ||
        msg.includes('authorize') ||
        msg.includes('permission') ||
        err.errNo === 10001 ||
        err.errNo === 10002);
}
/**
 * 存相册要两步：先把 PNG 写进用户目录拿 filePath，再交给 saveImageToPhotosAlbum。
 * 写盘失败直接 fail，不冒充「已保存」。
 */
function createTtHost(tt, opts = {}) {
    var _a;
    const fileName = (_a = opts.fileName) !== null && _a !== void 0 ? _a : 'shuobei.png';
    return {
        async saveImageToAlbum(png) {
            var _a, _b, _c;
            const fs = (_a = tt.getFileSystemManager) === null || _a === void 0 ? void 0 : _a.call(tt);
            const base = (_c = (_b = tt.env) === null || _b === void 0 ? void 0 : _b.USER_DATA_PATH) !== null && _c !== void 0 ? _c : '';
            if (!fs)
                return 'fail';
            const filePath = `${base}/${fileName}`;
            const written = await new Promise((resolve) => {
                fs.writeFile({
                    filePath,
                    data: png,
                    encoding: 'binary',
                    success: () => resolve(true),
                    fail: () => resolve(false),
                });
            });
            if (!written)
                return 'fail';
            return new Promise((resolve) => {
                tt.saveImageToPhotosAlbum({
                    filePath,
                    success: () => resolve('ok'),
                    fail: (err) => resolve(isAuthDenied(err) ? 'denied' : 'fail'),
                });
            });
        },
        async shareAppMessage({ title, desc, image }) {
            var _a, _b;
            // image 已由调用方落盘；这里只给分享卡片用
            void image;
            const imageUrl = `${(_b = (_a = tt.env) === null || _a === void 0 ? void 0 : _a.USER_DATA_PATH) !== null && _b !== void 0 ? _b : ''}/${fileName}`;
            return new Promise((resolve) => {
                tt.shareAppMessage({
                    title,
                    desc,
                    imageUrl,
                    success: () => resolve('ok'),
                    fail: (err) => {
                        var _a;
                        const msg = ((_a = err === null || err === void 0 ? void 0 : err.errMsg) !== null && _a !== void 0 ? _a : '').toLowerCase();
                        resolve(msg.includes('cancel') ? 'cancel' : 'cancel');
                    },
                });
            });
        },
        track(event, props) {
            var _a;
            (_a = tt.reportAnalytics) === null || _a === void 0 ? void 0 : _a.call(tt, event, props);
        },
    };
}
  };
  var entry = __req("platform/minigame-entry.js");
  var ttRef = typeof tt !== "undefined" ? tt : (typeof window !== "undefined" && window.tt ? window.tt : null);
  var boot = entry.start(ttRef, {}).then(function (r) {
    globalThis.__shuobeiBootDone = { renderMs: r.renderMs, family: r.family, saveState: r.saveState, shareState: r.shareState };
    return globalThis.__shuobeiBootDone;
  }, function (e) {
    globalThis.__shuobeiBootError = String((e && e.stack) || e);
    throw e;
  });
  globalThis.__shuobeiBoot = boot;
})();
