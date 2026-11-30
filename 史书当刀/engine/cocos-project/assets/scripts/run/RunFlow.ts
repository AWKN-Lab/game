/**
 * 一局 = 十二格 × 两步：先打一仗（战事定目击有无），再裁三纸（裁断定史书正文）。
 * 打输了那格就没有活着的人作目击，只剩档案与传闻——这一格分数必然掉。
 * 规则在 archive/core，战斗在 run/Battle，这里只管屏上的按钮与顺序。
 */

import {
  _decorator,
  Color,
  Component,
  Graphics,
  Label,
  Layers,
  Node,
  UITransform,
  Vec3,
} from 'cc';
import {
  CELL_COUNT,
  buildPage,
  cellsFromPicks,
  eventForCell,
  findSeed,
  mulberry32,
  resolveName,
  type PickKind,
  type PickRecord,
} from '../../archive/core/index';
// 史库符号直接进模块文件：走桶（index.ts 的 export *）时打包器会把它们解构成 undefined
import { applyPicksToCodex } from '../../archive/core/run';
import { createCodex, rewrittenCount, type Codex } from '../../archive/core/codex';
import { mountShuobeiSheet } from '../shuobei/renderSheet';
import { createRunTracker, type RunTracker } from './l1';
import type { RunResult } from '../../archive/core/types';
import {
  BOSS_NODE,
  OUTCOME_LABEL,
  START_TROOP,
  TACTIC_LABEL,
  applyBattle,
  enemyOf,
  newBattle,
  resolveBattle,
  type BattleResult,
  type BattleState,
  type Tactic,
} from './Battle';

const { ccclass } = _decorator;

const W = 750;
const H = 1334;

const INK = new Color(34, 31, 26, 255);
const INK_SOFT = new Color(109, 99, 85, 255);
const PAPER = new Color(245, 240, 228, 255);
const GOLD = new Color(168, 50, 42, 255);
const LINE = new Color(200, 189, 164, 255);
const MUTED = new Color(150, 140, 124, 255);

@ccclass('RunFlow')
export class RunFlow extends Component {
  private picks: PickRecord[] = [];
  private battle: BattleState = newBattle();
  private stage: Node | null = null;
  private lastResult: BattleResult | null = null;
  private codex: Codex = createCodex();
  /** 本局裁断后的史库：战报屏就按它显示，落印时直接落盘 */
  private codexNext: Codex | null = null;
  /** L1 契约：只认 node_copy / run_end 两条，出史书的数字都追得到这一局 */
  private tracker: RunTracker | null = null;

  public onOpenCodex: ((codex: Codex) => void) | null = null;
  public onPick: ((pick: PickKind, cellNo: number, result: BattleResult | null) => void) | null = null;
  public onFinish: ((picks: PickRecord[], battle: BattleState, codexNext: Codex, runResult: RunResult | null) => void) | null = null;
  /** 开局即报 runId，埋点那边不用等结算才知道是哪一局 */
  public onRunStart: ((runId: string) => void) | null = null;

  /** 注意：不能叫 start()——那是 Cocos 的生命周期钩子，引擎会无参再调一次，把传进来的史库冲掉 */
  beginRun(codex?: Codex): void {
    this.picks = [];
    this.battle = newBattle();
    this.lastResult = null;
    this.codexNext = null;
    this.codex = codex ?? createCodex();
    this.tracker = createRunTracker({
      runId: `r${Date.now().toString(36)}`,
      seed: 'demo',
      startedAt: new Date().toISOString(),
    });
    this.onRunStart?.(this.tracker.runId);
    this.buildStage();
    this.renderFight(1);
  }

  private buildStage(): void {
    if (this.stage) this.stage.destroy();
    const root = new Node('RunStage');
    root.layer = Layers.Enum.UI_2D;
    this.node.addChild(root);
    const tf = root.addComponent(UITransform);
    tf.setContentSize(W, H);
    tf.setAnchorPoint(0, 0);
    root.setPosition(new Vec3(-W / 2, -H / 2, 0));

    const paper = new Node('Paper');
    paper.layer = Layers.Enum.UI_2D;
    root.addChild(paper);
    const ptf = paper.addComponent(UITransform);
    ptf.setContentSize(W, H);
    ptf.setAnchorPoint(0, 0);
    const g = paper.addComponent(Graphics);
    g.fillColor = PAPER;
    g.rect(0, 0, W, H);
    g.fill();

    this.stage = root;
  }

  private clearStage(): void {
    if (!this.stage) return;
    for (const child of [...this.stage.children]) {
      if (child.name !== 'Paper') child.destroy();
    }
  }

  private label(parent: Node, text: string, x: number, y: number, size: number, color: Color, width = W - 100): Node {
    const node = new Node('Label');
    node.layer = Layers.Enum.UI_2D;
    parent.addChild(node);
    const tf = node.addComponent(UITransform);
    tf.setContentSize(width, size * 4.6);
    tf.setAnchorPoint(0, 1);
    node.setPosition(new Vec3(x, y, 0));
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = size;
    label.lineHeight = Math.round(size * 1.6);
    label.color = color;
    label.horizontalAlign = Label.HorizontalAlign.LEFT;
    label.verticalAlign = Label.VerticalAlign.TOP;
    label.overflow = Label.Overflow.CLAMP;
    label.enableWrapText = true;
    return node;
  }

  private button(parent: Node, text: string, x: number, y: number, w: number, h: number, onTap: () => void, dim = false): Node {
    const node = new Node('Btn');
    node.layer = Layers.Enum.UI_2D;
    parent.addChild(node);
    const tf = node.addComponent(UITransform);
    tf.setContentSize(w, h);
    tf.setAnchorPoint(0, 0);
    node.setPosition(new Vec3(x, y, 0));

    const g = node.addComponent(Graphics);
    g.lineWidth = 2;
    g.strokeColor = dim ? MUTED : LINE;
    g.roundRect(0, 0, w, h, 6);
    g.stroke();

    const inner = new Node('Text');
    inner.layer = Layers.Enum.UI_2D;
    node.addChild(inner);
    const itf = inner.addComponent(UITransform);
    itf.setContentSize(w, h);
    itf.setAnchorPoint(0.5, 0.5);
    inner.setPosition(new Vec3(w / 2, h / 2, 0));
    const label = inner.addComponent(Label);
    label.string = text;
    label.fontSize = 24;
    label.lineHeight = 30;
    label.color = dim ? MUTED : INK;
    label.horizontalAlign = Label.HorizontalAlign.CENTER;
    label.verticalAlign = Label.VerticalAlign.CENTER;
    label.overflow = Label.Overflow.SHRINK;

    if (!dim) node.on(Node.EventType.TOUCH_END, onTap, this);
    return node;
  }

  private rule(parent: Node, y: number): void {
    const node = new Node('Rule');
    node.layer = Layers.Enum.UI_2D;
    parent.addChild(node);
    node.addComponent(UITransform).setContentSize(W, 1);
    const g = node.addComponent(Graphics);
    g.lineWidth = 1;
    g.strokeColor = LINE;
    g.moveTo(0, y);
    g.lineTo(W, y);
    g.stroke();
  }

  private header(no: number, extra: string): void {
    if (!this.stage) return;
    this.label(this.stage, `第 ${no} 格 / 共 ${CELL_COUNT} 格　${extra}`, 50, H - 60, 22, INK_SOFT, W - 100);
    this.rule(this.stage, H - 80);
  }

  // ───────────────────────── 一、战事 ─────────────────────────

  private renderFight(no: number): void {
    if (!this.stage) return;
    this.clearStage();
    this.battle = { ...this.battle, node: no };
    const enemy = enemyOf(this.battle);
    const ev = eventForCell(no);
    const seed = findSeed(no);

    this.header(no, `余兵 ${this.battle.troop} ／ 折损 ${this.battle.casualties}`);
    this.label(this.stage, ev ? ev.title : seed.title, 50, H - 150, 44, INK, W - 100);
    this.label(
      this.stage,
      no === 12
        ? `决战。敌势约 ${enemy}，这一格输了，朔北就白打了。`
        : `当面的敌势约 ${enemy} 人。选一个打法。`,
      50,
      H - 230,
      24,
      INK_SOFT,
      W - 100,
    );

    this.rule(this.stage, H - 320);

    let by = 566;
    const bw = W - 100;
    const bh = 82;
    for (const t of ['assault', 'hold', 'flank'] as Tactic[]) {
      this.button(this.stage, TACTIC_LABEL[t], 50, by, bw, bh, () => this.fight(no, t));
      by -= 104;
    }
    this.label(this.stage, '战果决定这格有没有活人能作目击；输了，只剩档案与传闻可采。', 50, 296, 20, MUTED, W - 100);
  }

  private fight(no: number, tactic: Tactic): void {
    const r = resolveBattle(this.battle, tactic);
    this.battle = applyBattle(this.battle, r);
    this.lastResult = r;
    this.renderJudge(no, r);
  }

  // ───────────────────────── 二、裁断 ─────────────────────────

  private renderJudge(no: number, r: BattleResult): void {
    if (!this.stage) return;
    this.clearStage();
    const seed = findSeed(no);
    const ev = eventForCell(no);
    const color = r.outcome === 'loss' ? GOLD : INK;

    this.header(no, `余兵 ${this.battle.troop} ／ 折损 ${this.battle.casualties}`);
    this.label(
      this.stage,
      `${OUTCOME_LABEL[r.outcome]}　敌 ${r.enemy} · 折 ${r.lost} 人 · 余 ${this.battle.troop}` +
        (r.bossDown ? '　—— 敌酋已伏' : ''),
      50,
      H - 128,
      24,
      color,
      W - 100,
    );
    this.label(this.stage, ev ? ev.title : seed.title, 50, H - 190, 40, INK, W - 100);

    const papers: { tag: string; text: string; color: Color }[] = [{ tag: '档案', text: seed.archive, color: INK }];
    if (r.witness) papers.push({ tag: '目击', text: seed.witness, color: INK });
    else papers.push({ tag: '目击（无人）', text: '这一格无人回来，目击一栏只得空着。', color: MUTED });
    if (seed.rumor) papers.push({ tag: '传闻', text: seed.rumor.text, color: GOLD });

    let y = H - 280;
    for (const p of papers) {
      this.label(this.stage, `〔${p.tag}〕`, 50, y, 22, p.color, W - 100);
      const body = p.text.length > 40 ? `${p.text.slice(0, 38)}…` : p.text;
      this.label(this.stage, body, 50, y - 34, 24, p.color, W - 100);
      y -= 158;
    }

    this.rule(this.stage, y + 74);

    const bw = W - 100;
    const bh = 76;
    let by = 440;
    this.button(this.stage, '采信双源（档案＋目击）', 50, by, bw, bh, () => this.choose(no, 'dual', r), !r.witness);
    by -= 96;
    this.button(this.stage, '只信目击（单源）', 50, by, bw, bh, () => this.choose(no, 'witness', r), !r.witness);
    by -= 96;
    this.button(this.stage, '只信档案（单源）', 50, by, bw, bh, () => this.choose(no, 'archiveOnly', r));
    by -= 96;
    if (seed.rumor) {
      this.button(this.stage, '采信传闻（扣 5 分）', 50, by, bw, bh, () => this.choose(no, 'rumor', r));
    }
  }

  private choose(no: number, pick: PickKind, r: BattleResult): void {
    this.picks.push({ cellNo: no, eventId: eventForCell(no)?.id ?? null, pick });
    // 每格一次记名点：nodeId 保证幂等，同格重复点击不会被算两次
    if (this.tracker) {
      this.tracker.push({
        type: 'node_copy',
        runId: this.tracker.runId,
        nodeId: `c${no}`,
        at: new Date().toISOString(),
      });
    }
    this.onPick?.(pick, no, r);

    if (no >= CELL_COUNT) {
      this.report();
      return;
    }
    this.renderFight(no + 1);
  }

  // ───────────────────────── 三、战报与落印 ─────────────────────────

  private report(): void {
    if (!this.stage) return;
    this.clearStage();
    const b = this.battle;
    const next = applyPicksToCodex(this.codex, this.picks);
    this.codexNext = next;
    // 一局到此结束：run_end 只推一次，出史书必须经过它（L1 契约的硬门槛）
    if (this.tracker) {
      this.tracker.push({
        type: 'run_end',
        runId: this.tracker.runId,
        bossDown: this.lastResult?.bossDown ?? false,
        at: new Date().toISOString(),
      });
    }
    this.header(BOSS_NODE, '战报');
    this.label(this.stage, b.troop > 0 ? '朔北犹在' : '十二格后，军不成军', 50, H - 160, 48, INK, W - 100);
    this.label(
      this.stage,
      `大胜 ${b.great} 格　惨胜 ${b.win} 格　败走 ${b.loss} 格\n余兵 ${b.troop} / ${START_TROOP}　折损 ${b.casualties} 人\n敌酋${this.lastResult?.bossDown ? '已伏' : '未伏'}`,
      50,
      H - 260,
      26,
      INK,
      W - 100,
    );
    this.label(
      this.stage,
      `史库：载入 revision ${this.codex.revision} → 本局后 ${next.revision} · 已改 ${rewrittenCount(next)} 条`,
      50,
      H - 430,
      22,
      INK_SOFT,
      W - 100,
    );
    this.rule(this.stage, 640);
    this.button(this.stage, '落印成史', 50, 520, 320, 90, () => this.finish());
    this.button(this.stage, '翻看史库', 390, 520, W - 390 - 50, 90, () => this.onOpenCodex?.(this.codexNext ?? this.codex));
  }

  private finish(): void {
    const cells = cellsFromPicks(this.picks);
    const name = resolveName('沈砚', mulberry32(11));
    const page = buildPage({ cells, name });
    const codexNext = this.codexNext ?? applyPicksToCodex(this.codex, this.picks);
    this.codex = codexNext;
    console.log(`[run] 史库 revision ${codexNext.revision}（本局改写 ${rewrittenCount(codexNext)} 条）`);

    // 出史书走 L1 契约过账：RunResult 里带着 runId / nodeCopyCount / bossDown，数字都能追回这一局
    let runResult: RunResult | null = null;
    try {
      runResult = this.tracker ? this.tracker.finish(cells, this.picks) : null;
      if (runResult) {
        console.log(`[run] RunResult runId=${runResult.runId} 记名点=${runResult.nodeCopyCount} 敌酋伏=${runResult.bossDown}`);
      }
    } catch (e) {
      console.warn('[run] L1 契约没过账，史书照出但数字不可追', e);
    }
    this.onFinish?.(this.picks, this.battle, codexNext, runResult);
    this.clearStage();
    if (this.stage) this.stage.destroy();
    this.stage = null;
    void mountShuobeiSheet(this.node, 'run', page)
      .then((r) => console.log(`[run] 十二格裁完，史书面 nodes=${r.nodeCount}`))
      .catch((e) => console.error('[run] 出史书失败', e));
  }
}

export function startRunFlow(
  parent: Node,
  hooks: {
    onPick?: (pick: PickKind, cellNo: number, result: BattleResult | null) => void;
    onRunStart?: (runId: string) => void;
    onFinish?: (picks: PickRecord[], battle: BattleState, codexNext: Codex, runResult: RunResult | null) => void;
    onOpenCodex?: (codex: Codex) => void;
    codex?: Codex;
  } = {},
): RunFlow {
  const node = new Node('Run');
  node.layer = Layers.Enum.UI_2D;
  parent.addChild(node);
  const flow = node.addComponent(RunFlow);
  flow.onPick = hooks.onPick ?? null;
  flow.onOpenCodex = hooks.onOpenCodex ?? null;
  flow.onRunStart = hooks.onRunStart ?? null;
  flow.onFinish = hooks.onFinish ?? null;
  flow.beginRun(hooks.codex);
  return flow;
}









