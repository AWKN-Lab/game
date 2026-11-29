/**
 * 探针入口：把一页史书挂成真 Label / Graphics，并把 probe() 的数字摊到全局。
 * 目的不是做产品，而是回答三个问题：① 750×2000 与 750×1334 两版在引擎里是否都成页；
 * ② 撤掉 0.24 补正、改走 ascent 摆框之后，字是否还齐着基线；
 * ③ Graphics（横线、条、朱印框）有没有画在规格给的位置上。
 *
 * 地址栏加 `?spec=short` 出短页（750×1334），不加是长图（750×2000）。
 */
import {
  _decorator,
  Camera,
  Canvas,
  Color,
  Component,
  Font,
  Node,
  ResolutionPolicy,
  UITransform,
  Vec3,
  profiler,
  resources,
  view,
} from 'cc';
import { SheetMount } from './SheetMount';
import { buildPage, runOfPreset, resolveName, mulberry32 } from '../archive/core/index';
import type { Measure, SheetSpec } from '../archive/core/layout';
import { LONG_SPEC, SHORT_SPEC } from '../archive/core/layout';
import { toCocosNodes } from '../archive/render/cocos-adapter';

const { ccclass } = _decorator;

@ccclass('Boot')
export class Boot extends Component {
  start() {
    const spec = pickSpec();
    view.setDesignResolutionSize(spec.width, spec.height, ResolutionPolicy.SHOW_ALL);
    profiler.hideStats();
    resources.load('fonts/ShuobeiKai', Font, async (err, font) => {
      if (err) console.warn('[boot] 字体没取到，退回系统字体：', err);
      try {
        await this.mountSheet(font ?? null, spec);
      } catch (e) {
        console.error('[boot] 挂载失败', e);
        (globalThis as any).__probeError = String(e);
      }
    });
  }

  /** 版式换行要按真字体量宽：把同一份 ttf 注册成 FontFace，用 canvas 量。 */
  private async makeMeasure(font: Font | null): Promise<Measure> {
    const fallback: Measure = (text, size) => text.length * size;
    try {
      const url = (font as any)?.nativeUrl || (font as any)?._nativeAsset;
      if (!url || typeof FontFace === 'undefined') return fallback;
      const face = new FontFace('ShuobeiKaiProbe', `url(${url})`);
      await face.load();
      (document as any).fonts.add(face);
      const ctx = document.createElement('canvas').getContext('2d')!;
      return (text: string, size: number) => {
        ctx.font = `${size}px ShuobeiKaiProbe`;
        return ctx.measureText(text).width;
      };
    } catch (e) {
      console.warn('[boot] 字体量宽失败，按字宽估算：', e);
      return fallback;
    }
  }

  private async mountSheet(font: Font | null, spec: SheetSpec) {
    const host = new Node('SheetHost');
    this.node.addChild(host);
    // 程序的 Canvas 要自己给尺寸和位置：引擎只在场景加载时替场景里的 Canvas 对齐屏幕，
    // 运行期补的不会，于是默认 100×100、原点在屏幕中心，整页会偏到右上角被裁掉。
    const hostUi = host.addComponent(UITransform);
    hostUi.setContentSize(spec.width, spec.height);
    hostUi.setAnchorPoint(0.5, 0.5);
    host.setPosition(new Vec3(spec.width / 2, spec.height / 2, 0));

    const canvas = host.addComponent(Canvas);
    canvas.alignCanvasWithScreen = false;
    const camNode = new Node('SheetCamera');
    const cam = camNode.addComponent(Camera);
    cam.projection = Camera.ProjectionType.ORTHO;
    // 正交高度要自己给：Canvas 只在 alignCanvasWithScreen 时按设计尺寸改相机，
    // 这里关掉了对齐，不改就是默认 10，整页被裁成一条。
    cam.orthoHeight = spec.height / 2;
    cam.clearFlags = Camera.ClearFlag.SOLID_COLOR;
    // 纸色打底：渲染层只画 Label/Graphics，没有 DOM 的 page 背景，清屏色就是纸
    cam.clearColor = new Color(245, 240, 228, 255);
    camNode.setPosition(new Vec3(0, 0, 1000));
    host.addChild(camNode);
    canvas.cameraComponent = cam;

    const mountNode = new Node('SheetMount');
    mountNode.addComponent(UITransform);
    host.addChild(mountNode);
    // 版式坐标以页左下为原点，而 Canvas 节点中心在屏幕中心
    mountNode.setPosition(new Vec3(-spec.width / 2, -spec.height / 2, 0));

    const mount = mountNode.addComponent(SheetMount);
    mount.pageWidth = spec.width;
    mount.pageHeight = spec.height;
    mount.font = font;

    const page = buildPage({
      cells: runOfPreset('example').cells,
      name: resolveName('沈砚', mulberry32(11)),
    });
    const measure = await this.makeMeasure(font);
    const specs = toCocosNodes(page, measure, spec, { footnote: true });
    const t0 = performance.now();
    mount.mountFromSpecs(specs);
    const ms = performance.now() - t0;

    const probe = mount.probe();
    let worst = 0;
    for (const p of probe) worst = Math.max(worst, Math.abs(p.baselineFromBox - p.baselineWanted));
    const summary = {
      page: `${spec.width}×${spec.height}`,
      nodes: mount.nodeCount,
      labels: probe.length,
      graphics: specs.filter((s) => s.kind === 'Graphics').length,
      font: font ? 'ShuobeiKai.ttf' : 'system',
      ms: Number(ms.toFixed(1)),
      score: page.score.value,
      tier: page.tierLabel,
      worstBaselineDelta: Number(worst.toFixed(3)),
      first: probe[0],
      last: probe[probe.length - 1],
      canvasSize: host.getComponent(UITransform)?.contentSize,
      visible: view.getVisibleSize(),
    };
    (globalThis as any).__probe = summary;
    (globalThis as any).__probeRows = probe;
    // 图形节点原样交出去，给像素核对用：名字、位置、尺寸都在规格坐标系里
    (globalThis as any).__probeSpecs = specs.map((s) => ({
      name: s.name,
      kind: s.kind,
      x: s.x,
      y: s.y,
      w: s.w,
      h: s.h,
      fill: (s as any).graphics?.fill ?? null,
    }));
    console.log('[probe]', JSON.stringify(summary));
    const el = document.getElementById('probe-out');
    if (el) el.textContent = JSON.stringify(summary, null, 2);
  }
}

/** 地址栏参数决定出哪一版；默认长图。 */
function pickSpec(): SheetSpec {
  try {
    return /spec=short/.test(location.search) ? SHORT_SPEC : LONG_SPEC;
  } catch {
    return LONG_SPEC;
  }
}
