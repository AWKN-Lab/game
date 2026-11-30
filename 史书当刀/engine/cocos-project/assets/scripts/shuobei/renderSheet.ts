/**
 * 把 L2 的史书页挂进 Cocos：一条路径 = 一页史书。
 * 规则与版面全在 archive/core 与 archive/render，这里只做三件事——
 * 载字体、给引擎版量宽（measure）、把节点规格交给 SheetMount。
 *
 * 为什么量宽要自己做一个：layoutSheet 靠 (text, fontSize) => width 断行，
 * 浏览器用 canvas.measureText，引擎里得用真 Label 量，否则换行会漂。
 */

import {
  Color,
  Font,
  Graphics,
  Label,
  Layers,
  Node,
  UIOpacity,
  UITransform,
  Vec3,
  resources,
} from 'cc';
import {
  buildPage,
  mulberry32,
  resolveName,
  runOfPreset,
  SHORT_SPEC,
  type Measure,
  type PageModel,
} from '../../archive/core/index';
import { toCocosNodes, auditNodes, type CocosNodeSpec } from '../../archive/render/cocos-adapter';
import { THEME } from '../../archive/render/theme';
import { SheetMount } from './SheetMount';

const FONT_RES = 'fonts/ShuobeiKai';

export interface MountResult {
  presetId: string;
  nodeCount: number;
  audited: string[];
  systemFontFallback: boolean;
}

/** 只加载一次，失败不致命：退回系统字体，字形与行宽会变，日志里点名 */
function loadKaiFont(): Promise<Font | null> {
  return new Promise((resolve) => {
    resources.load(FONT_RES, Font, (err, font) => {
      if (err || !font) {
        console.warn(`[sheet] 字体没载到（${FONT_RES}）：${err ? err.message : 'null'}，退回系统字体`);
        resolve(null);
        return;
      }
      resolve(font);
    });
  });
}

/**
 * 用一只看不见的 Label 量宽。
 * Label 的 contentSize 在 overflow=NONE 时会跟着文本走，所以量完读 UITransform.width。
 */
function makeLabelMeasure(parent: Node, font: Font | null): Measure {
  const node = new Node('Measure');
  node.layer = Layers.Enum.UI_2D;
  node.setPosition(new Vec3(-4000, -4000, 0));
  parent.addChild(node);
  node.addComponent(UITransform).setAnchorPoint(0, 0);
  const opacity = node.addComponent(UIOpacity);
  opacity.opacity = 0;

  const label = node.addComponent(Label);
  label.overflow = Label.Overflow.NONE;
  label.enableWrapText = false;
  label.horizontalAlign = Label.HorizontalAlign.LEFT;
  label.verticalAlign = Label.VerticalAlign.TOP;
  if (font) {
    label.font = font;
    label.useSystemFont = false;
  } else {
    label.useSystemFont = true;
  }

  let fallbacks = 0;
  const measure = ((text: string, fontSize: number) => {
    if (!text) return 0;
    label.fontSize = fontSize;
    label.lineHeight = Math.round(fontSize * 1.3);
    label.string = text;
    // 引擎内部靠这一下重算渲染数据并刷新 contentSize
    (label as unknown as { updateRenderData(force?: boolean): void }).updateRenderData(true);
    const w = node.getComponent(UITransform)!.width;
    if (w > 0) return w;
    // 极端情况（字体未就绪）兜底：中日韩按 1em、其余按 0.55em 估，并记账
    fallbacks++;
    let est = 0;
    for (const ch of text) est += ch.charCodeAt(0) > 0x2e7f ? fontSize : fontSize * 0.55;
    return est;
  }) as Measure & { fallbackCount?: () => number };

  measure.fallbackCount = () => fallbacks;
  return measure;
}

/**
 * 在 parent（通常是 Canvas）上挂一页史书。
 * presetId 取 L2 的九条自测路径之一（example / strict / slant / avoid / floor / edge79 / end92 / rumor / none）。
 */
export async function mountShuobeiSheet(
  parent: Node,
  presetId = 'example',
  page: PageModel | null = null,
): Promise<MountResult> {
  const font = await loadKaiFont();

  const model =
    page ??
    buildPage({
      cells: runOfPreset(presetId).cells,
      name: resolveName('沈砚', mulberry32(11)),
    });

  const root = new Node('SheetPage');
  root.layer = Layers.Enum.UI_2D;
  parent.addChild(root);
  const tf = root.addComponent(UITransform);
  tf.setContentSize(SHORT_SPEC.width, SHORT_SPEC.height);
  tf.setAnchorPoint(0, 0);
  // Canvas 锚点在中心，页面锚点在左下：贴到设计区左下角
  root.setPosition(new Vec3(-SHORT_SPEC.width / 2, -SHORT_SPEC.height / 2, 0));

  // 节点规格里只有线与字，纸底是 HTML 版的 CSS 铺的；引擎里得自己铺一层，否则黑底黑字
  const paper = new Node('Paper');
  paper.layer = Layers.Enum.UI_2D;
  root.addChild(paper);
  const paperTf = paper.addComponent(UITransform);
  paperTf.setContentSize(SHORT_SPEC.width, SHORT_SPEC.height);
  paperTf.setAnchorPoint(0, 0);
  const paperG = paper.addComponent(Graphics);
  const paperColor = new Color();
  paperColor.fromHEX(THEME.paper); // fromHEX 是就地改，不返回值
  paperG.fillColor = paperColor;
  paperG.rect(0, 0, SHORT_SPEC.width, SHORT_SPEC.height);
  paperG.fill();

  const mount = root.addComponent(SheetMount);
  mount.pageWidth = SHORT_SPEC.width;
  mount.pageHeight = SHORT_SPEC.height;
  mount.font = font;

  const measure = makeLabelMeasure(root, font);
  const specs: CocosNodeSpec[] = toCocosNodes(model, measure, SHORT_SPEC, { footnote: false });
  const audited = auditNodes(specs, SHORT_SPEC.width, SHORT_SPEC.height);
  mount.mountFromSpecs(specs);

  // SheetMount 里是一堆 new Node()，默认层是 DEFAULT；Canvas 的相机只看 UI_2D，
  // 不挨个改层就会挂满 69 个节点却一像素都不显示（踩过一次）。
  const applyLayer = (n: Node): void => {
    n.layer = Layers.Enum.UI_2D;
    for (const child of n.children) applyLayer(child);
  };
  applyLayer(root);

  const fallback = (measure as unknown as { fallbackCount(): number }).fallbackCount();
  if (fallback > 0) console.warn(`[sheet] measure 兜底 ${fallback} 次，换行可能不准`);
  if (audited.length) console.warn(`[sheet] 版面自检 ${audited.length} 条：${audited.join('；')}`);

  return {
    presetId,
    nodeCount: mount.nodeCount,
    audited,
    systemFontFallback: !font,
  };
}

