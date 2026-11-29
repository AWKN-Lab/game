/**
 * Cocos Creator 3.8 组件：把 toCocosNodePlan() 出来的节点描述真的挂成 Label / Graphics。
 * 放进 Cocos 工程时：把 archive/render/{cocos-adapter,cocos-mount,theme}.ts 和本文件
 * 一起拷到 assets/scripts/shuobei/ 下（保持同层相对路径即可），见 engine/README.md。
 *
 * 坐标：父节点（本组件挂在的 Node）要给 UITransform 设 anchor (0,0)，尺寸 750×2000，
 * 于是 plan 里左下原点的 position 可以直接 setPosition 用，不再翻一次。
 *
 * 基线：Label 只认 TOP / CENTER / BOTTOM（3.8 没有 BASELINE），所以基线不交给引擎猜：
 * plan 已按 ascent 把每个框摆好（框顶 = 基线 + ascentPx，框高 = 行高），这里原样照搬。
 * 真机上要核对时用 probe()，它把框顶、框底、反推出来的基线和期望值一起打出来。
 */
import {
  _decorator,
  CCInteger,
  Color,
  Component,
  Font,
  Graphics,
  Label,
  Node,
  Size,
  UITransform,
  Vec3,
} from 'cc';
import { baselineOf, toCocosNodePlan, type CocosNodePlan, type HAlign } from '../../archive/render/cocos-mount';
import type { CocosNodeSpec } from '../../archive/render/cocos-adapter';
import { FONT } from '../../archive/render/theme';

const { ccclass, property } = _decorator;

function colorOf(hex: string): Color {
  const c = new Color();
  c.fromHEX(hex);
  return c;
}

function hAlignOf(v: HAlign) {
  if (v === 'RIGHT') return Label.HorizontalAlign.RIGHT;
  if (v === 'CENTER') return Label.HorizontalAlign.CENTER;
  return Label.HorizontalAlign.LEFT;
}

@ccclass('SheetMount')
export class SheetMount extends Component {
  @property({ type: CCInteger })
  pageWidth = 750;

  @property({ type: CCInteger })
  pageHeight = 2000;

  /** 楷体子集（.ttf，不是 woff2）；留空则退回系统字体，字形会变，仅供粗看 */
  @property(Font)
  font: Font | null = null;

  private built: Node[] = [];
  private labels: { node: Node; plan: CocosNodePlan }[] = [];

  onLoad() {
    const t = this.getComponent(UITransform) ?? this.addComponent(UITransform);
    t.setContentSize(new Size(this.pageWidth, this.pageHeight));
    t.setAnchorPoint(0, 0);
  }

  /** 清场重挂：一局一页，不叠旧节点 */
  mountFromSpecs(specs: CocosNodeSpec[]) {
    this.mount(toCocosNodePlan(specs));
  }

  mount(plan: CocosNodePlan[]) {
    this.clear();

    for (const p of plan) {
      const node = new Node(p.name);
      const ui = node.addComponent(UITransform);
      ui.setContentSize(new Size(p.size.width, p.size.height));
      ui.setAnchorPoint(p.anchor.x, p.anchor.y);
      node.setPosition(new Vec3(p.position.x, p.position.y, 0));

      if (p.kind === 'Label' && p.label) {
        const label = node.addComponent(Label);
        label.string = p.label.text;
        label.fontSize = p.label.fontSize;
        label.lineHeight = p.label.lineHeight;
        label.color = colorOf(p.color);
        label.horizontalAlign = hAlignOf(p.label.horizontalAlign);
        label.verticalAlign = Label.VerticalAlign.TOP;
        label.overflow = Label.Overflow.CLAMP;
        label.enableWrapText = false;
        if (this.font) {
          label.font = this.font;
          label.useSystemFont = false;
        } else {
          label.useSystemFont = true;
          label.fontFamily = FONT;
        }
        this.labels.push({ node, plan: p });
      }

      if (p.kind === 'Graphics' && p.graphics) {
        const g = node.addComponent(Graphics);
        const { strokeWidth, inset, roundRadius } = p.graphics;
        if (strokeWidth > 0) {
          g.lineWidth = strokeWidth;
          g.strokeColor = colorOf(p.color);
          if (roundRadius > 0) {
            g.roundRect(inset, inset, p.size.width - inset * 2, p.size.height - inset * 2, roundRadius);
          } else {
            g.rect(inset, inset, p.size.width - inset * 2, p.size.height - inset * 2);
          }
          g.stroke();
        } else {
          g.fillColor = colorOf(p.color);
          g.rect(0, 0, p.size.width, p.size.height);
          g.fill();
        }
      }

      this.node.addChild(node);
      this.built.push(node);
    }
  }

  /**
   * 真机核对用：对每个 Label，报「框顶 / 框底 / 由框反推的基线 / plan 期望基线」。
   * 括号里那个差值恒为 0（同一套代数），真正要看的是截图里字有没有齐着基线：
   * 若整页字一起偏，说明字体 ascent 与 theme.ts 的 ascentRatio 不符，改那个常数。
   */
  probe() {
    return this.labels.map(({ node, plan }) => {
      const ui = node.getComponent(UITransform)!;
      const top = plan.position.y + ui.height * (1 - plan.anchor.y);
      const bottom = top - ui.height;
      return {
        name: plan.name,
        text: plan.label!.text.slice(0, 8),
        top,
        bottom,
        baselineFromBox: top - plan.label!.ascentPx,
        baselineWanted: baselineOf(plan),
      };
    });
  }

  clear() {
    for (const n of this.built) n.destroy();
    this.built = [];
    this.labels = [];
  }

  /** 已挂了多少个节点（验收时读一眼） */
  get nodeCount() {
    return this.built.length;
  }
}
