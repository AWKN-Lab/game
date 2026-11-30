/**
 * 史库翻看页：60 条词条，一页六条，正文按当前状态取（正本 / 传闻版 / 待校勘）。
 * 只读——这里不改史库，改写只发生在裁断那一屏。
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
import { bodyOf, rewrittenCount, type Codex, type CodexEntry } from '../../archive/core/codex';

const { ccclass } = _decorator;

const W = 750;
const H = 1334;
const PAGE_SIZE = 5;

const INK = new Color(34, 31, 26, 255);
const INK_SOFT = new Color(109, 99, 85, 255);
const PAPER = new Color(245, 240, 228, 255);
const GOLD = new Color(168, 50, 42, 255);
const LINE = new Color(200, 189, 164, 255);
const MUTED = new Color(150, 140, 124, 255);

const STATE_LABEL: Record<CodexEntry['state'], string> = {
  canon: '正本',
  rumor: '传闻版',
  pending: '待校勘',
};

@ccclass('CodexView')
export class CodexView extends Component {
  private codex: Codex | null = null;
  private page = 0;
  private onClose: (() => void) | null = null;

  show(codex: Codex, onClose: () => void): void {
    this.codex = codex;
    this.page = 0;
    this.onClose = onClose;
    this.render();
  }

  private label(parent: Node, text: string, x: number, y: number, size: number, color: Color, width = W - 100): Node {
    const node = new Node('Label');
    node.layer = Layers.Enum.UI_2D;
    parent.addChild(node);
    const tf = node.addComponent(UITransform);
    tf.setContentSize(width, size * 3.2);
    tf.setAnchorPoint(0, 1);
    node.setPosition(new Vec3(x, y, 0));
    const label = node.addComponent(Label);
    label.string = text;
    label.fontSize = size;
    label.lineHeight = Math.round(size * 1.55);
    label.color = color;
    label.horizontalAlign = Label.HorizontalAlign.LEFT;
    label.verticalAlign = Label.VerticalAlign.TOP;
    label.overflow = Label.Overflow.CLAMP;
    label.enableWrapText = true;
    return node;
  }

  private button(parent: Node, text: string, x: number, y: number, w: number, h: number, onTap: () => void, dim = false): void {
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

  private clear(): void {
    for (const child of [...this.node.children]) child.destroy();
  }

  private render(): void {
    if (!this.codex) return;
    this.clear();
    const codex = this.codex;
    const entries = codex.entries;
    const pages = Math.max(1, Math.ceil(entries.length / PAGE_SIZE));
    const from = this.page * PAGE_SIZE;
    const shown = entries.slice(from, from + PAGE_SIZE);

    // 纸底
    const paper = new Node('Paper');
    paper.layer = Layers.Enum.UI_2D;
    this.node.addChild(paper);
    const ptf = paper.addComponent(UITransform);
    ptf.setContentSize(W, H);
    ptf.setAnchorPoint(0, 0);
    paper.setPosition(new Vec3(-W / 2, -H / 2, 0));
    const bg = paper.addComponent(Graphics);
    bg.fillColor = PAPER;
    bg.rect(0, 0, W, H);
    bg.fill();

    const root = new Node('CodexPage');
    root.layer = Layers.Enum.UI_2D;
    this.node.addChild(root);
    const rtf = root.addComponent(UITransform);
    rtf.setContentSize(W, H);
    rtf.setAnchorPoint(0, 0);
    root.setPosition(new Vec3(-W / 2, -H / 2, 0));

    this.label(root, `史库　${entries.length} 条 · revision ${codex.revision} · 已改 ${rewrittenCount(codex)} 条`, 50, H - 60, 22, INK_SOFT);
    this.rule(root, H - 88);

    let y = H - 130;
    for (const e of shown) {
      const tag = STATE_LABEL[e.state];
      const tagColor = e.state === 'rumor' ? GOLD : e.state === 'pending' ? MUTED : INK;
      this.label(root, `${e.title}　〔${tag}〕`, 50, y, 26, tagColor);
      const body = bodyOf(e);
      const text = body.length > 56 ? `${body.slice(0, 54)}…` : body;
      this.label(root, text, 50, y - 40, 22, e.state === 'pending' ? MUTED : INK);
      y -= 174;
    }

    this.rule(root, 300);
    this.label(root, `第 ${this.page + 1} / ${pages} 页`, 50, 262, 20, INK_SOFT);

    const bw = 190;
    const bh = 72;
    this.button(root, '上一页', 50, 150, bw, bh, () => this.turn(-1), this.page <= 0);
    this.button(root, '下一页', 260, 150, bw, bh, () => this.turn(1), this.page >= pages - 1);
    this.button(root, '收起', 470, 150, W - 470 - 50, bh, () => this.close());
  }

  private turn(delta: number): void {
    if (!this.codex) return;
    const pages = Math.max(1, Math.ceil(this.codex.entries.length / PAGE_SIZE));
    const next = Math.min(pages - 1, Math.max(0, this.page + delta));
    if (next === this.page) return;
    this.page = next;
    this.render();
  }

  private close(): void {
    const cb = this.onClose;
    this.onClose = null;
    this.node.destroy();
    cb?.();
  }
}

/** 开一页史库；返回组件本身便于测试读状态 */
export function openCodexView(parent: Node, codex: Codex, onClose: () => void = () => {}): CodexView {
  const node = new Node('CodexView');
  node.layer = Layers.Enum.UI_2D;
  parent.addChild(node);
  const view = node.addComponent(CodexView);
  view.show(codex, onClose);
  return view;
}

