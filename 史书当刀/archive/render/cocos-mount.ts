/**
 * 引擎侧挂载：把 CocosNodeSpec 变成引擎真的会用的节点数据——
 * position（左下原点的节点中心）、size（UITransform）、anchor（锚点）、
 * Label 的对齐与溢出、Graphics 的描边参数。
 *
 * 基线这件事只在下面一处换算：Cocos 3.8 的 Label 只有 TOP / CENTER / BOTTOM 三种
 * 纵向对齐，没有 BASELINE，所以不用「让引擎自己找基线」，而是把节点框按字体度量摆好：
 *
 *   框高 = 行高
 *   框顶 = 基线 + ascentPx（ascentPx = 字号 × 220/256，取自 simkai.ttf 的 hhea）
 *   框中心 = 框顶 − 行高/2
 *
 * 于是 Label.verticalAlign = TOP 时，文本块顶落在框顶，基线正好回到规格给的 y。
 * 真机若整体偏零点几字，只改 theme.ts 里的 ascentRatio。
 */
import type { CocosNodeSpec } from './cocos-adapter.ts';
import { FONT_METRICS } from './theme.ts';

export type HAlign = 'LEFT' | 'CENTER' | 'RIGHT';
export type VAlign = 'TOP';

export interface CocosNodePlan {
  name: string;
  kind: 'Label' | 'Graphics';
  position: { x: number; y: number };
  size: { width: number; height: number };
  anchor: { x: number; y: number };
  color: string;
  label?: {
    text: string;
    fontSize: number;
    lineHeight: number;
    horizontalAlign: HAlign;
    /** 引擎只认 TOP / CENTER / BOTTOM：一律用 TOP，靠节点框摆基线 */
    verticalAlign: VAlign;
    overflow: 'CLAMP';
    /** 框顶高于基线的量，挂载端用它自检框底位置 */
    ascentPx: number;
  };
  graphics?: {
    strokeWidth: number;
    inset: number;
    roundRadius: number;
  };
}

function align(align: CocosNodeSpec['align']): HAlign {
  if (align === 'right') return 'RIGHT';
  if (align === 'center') return 'CENTER';
  return 'LEFT';
}

/** 规格的 anchorX 是「x 落在哪条边上」，换成节点锚点只需 0 / 0.5 / 1 */
function anchorXOf(n: CocosNodeSpec): number {
  if (n.anchorX === 1) return 1;
  if (n.anchorX === 0.5) return 0.5;
  return 0;
}

/** 由 plan 反推基线：框顶 − ascent。挂载端与测试都用这一条，避免两处各算一遍 */
export function baselineOf(p: CocosNodePlan): number | null {
  if (p.kind !== 'Label' || !p.label) return null;
  return p.position.y + p.size.height / 2 - p.label.ascentPx;
}

export function toCocosNodePlan(nodes: CocosNodeSpec[], opts: { roundRadius?: number } = {}): CocosNodePlan[] {
  const radius = opts.roundRadius ?? 0;

  return nodes.map((n) => {
    if (n.kind === 'Graphics') {
      // Graphics 在节点坐标系里从原点画，节点锚点放左下，节点位置即矩形下边
      return {
        name: n.name,
        kind: 'Graphics' as const,
        position: { x: n.x, y: n.y },
        size: { width: n.w, height: n.h },
        anchor: { x: 0, y: 0 },
        color: n.color,
        graphics: {
          strokeWidth: n.strokeWidth ?? 0,
          inset: n.inset ?? 0,
          roundRadius: radius,
        },
      };
    }

    const ax = anchorXOf(n);
    const fs = n.fontSize ?? 16;
    const lineHeight = n.lineHeight ?? fs * 1.4;
    const ascentPx = fs * FONT_METRICS.ascentRatio;
    // x 是锚点处：左对齐取左缘、右对齐取右缘、居中取中心
    const centerX = ax === 1 ? n.x - n.w / 2 : ax === 0 ? n.x + n.w / 2 : n.x;

    return {
      name: n.name,
      kind: 'Label' as const,
      position: { x: centerX, y: n.y + ascentPx - lineHeight / 2 },
      size: { width: n.w, height: lineHeight },
      anchor: { x: 0.5, y: 0.5 },
      color: n.color,
      label: {
        text: n.text ?? '',
        fontSize: fs,
        lineHeight,
        horizontalAlign: align(n.align),
        verticalAlign: 'TOP' as const,
        overflow: 'CLAMP' as const,
        ascentPx,
      },
    };
  });
}
