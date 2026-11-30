/**
 * 安全区换算：物理像素 -> 设计坐标（750×1334，FIXED_WIDTH）
 * 纯函数，不引引擎。Boot.ts 只负责把这里算出来的数字塞进节点。
 */

export interface DesignSize {
  width: number;
  height: number;
}

export interface Insets {
  top: number;
  bottom: number;
  left: number;
  right: number;
}

export interface SafeAreaSource {
  windowWidth: number;
  windowHeight: number;
  screenWidth: number;
  screenHeight: number;
  safeArea?: { left: number; top: number; right: number; bottom: number };
}

export interface Framing {
  /** 设计单位/物理像素：750/windowWidth */
  scale: number;
  /** 设计坐标下的可视区（宽固定 750，高随屏幕变化） */
  viewport: { width: number; height: number };
  /** 设计坐标下的安全内边距，已做上下限裁剪 */
  safe: Insets;
  /** 竖屏下左右内边距恒为 0，横屏/折叠屏才可能有值 */
  landscape: boolean;
}

export const DESIGN: DesignSize = { width: 750, height: 1334 };

/** 上限：超过这个数的刘海多半是把状态栏算了两遍，或者机型取到了错误 safeArea */
export const INSET_CAP: Insets = { top: 88, bottom: 68, left: 0, right: 0 };

/** 兜底：拿不到 safeArea 时按"有一点点刘海"处理，宁留白不压字 */
export const INSET_FALLBACK: Insets = { top: 44, bottom: 34, left: 0, right: 0 };

function clampNumber(v: number, min: number, max: number): number {
  if (!isFinite(v)) return min;
  return Math.min(max, Math.max(min, v));
}

export function scaleOf(sys: SafeAreaSource, design: DesignSize = DESIGN): number {
  const w = sys.windowWidth > 0 ? sys.windowWidth : 375;
  return design.width / w;
}

/** 物理像素安全区 -> 设计坐标内边距 */
export function insetsFromSystem(sys: SafeAreaSource, design: DesignSize = DESIGN): Insets {
  const scale = scaleOf(sys, design);
  if (!sys.safeArea) {
    return {
      top: INSET_FALLBACK.top * scale,
      bottom: INSET_FALLBACK.bottom * scale,
      left: 0,
      right: 0,
    };
  }
  const sa = sys.safeArea;
  const topPx = Math.max(0, sa.top);
  const bottomPx = Math.max(0, sys.screenHeight - sa.bottom);
  const leftPx = Math.max(0, sa.left);
  const rightPx = Math.max(0, sys.screenWidth - sa.right);
  return {
    top: topPx * scale,
    bottom: bottomPx * scale,
    left: leftPx * scale,
    right: rightPx * scale,
  };
}

export function clampInsets(raw: Insets, cap: Insets = INSET_CAP): Insets {
  return {
    top: clampNumber(raw.top, 0, cap.top),
    bottom: clampNumber(raw.bottom, 0, cap.bottom),
    left: clampNumber(raw.left, 0, cap.left),
    right: clampNumber(raw.right, 0, cap.right),
  };
}

/** 竖屏安全区必须有上限，否则某些机型会把 88 变成 200，HUD 直接掉到屏幕中间 */
export function computeFraming(sys: SafeAreaSource, design: DesignSize = DESIGN): Framing {
  const scale = scaleOf(sys, design);
  const width = design.width;
  const height = Math.round((sys.windowHeight || 812) * scale);
  const raw = insetsFromSystem(sys, design);
  const landscape = (sys.windowWidth || 0) > (sys.windowHeight || 0);
  const safe = clampInsets(raw);
  if (landscape) {
    // 横屏左右才吃安全区，竖屏强制 0，避免"文字被挤成一条"
    safe.left = raw.left;
    safe.right = raw.right;
  } else {
    safe.left = 0;
    safe.right = 0;
  }
  return { scale, viewport: { width, height }, safe, landscape };
}

export interface HudLayout {
  /** 顶部状态条：从 safe.top 开始，向下 96 设计单位 */
  status: { x: number; y: number; width: number; height: number };
  /** 摇杆区：贴底，避让 safe.bottom */
  stick: { x: number; y: number; width: number; height: number };
  /** 结算/广告按钮区：贴底居中，避让 safe.bottom */
  actionBar: { x: number; y: number; width: number; height: number };
  /** 可放内容的净高 */
  contentHeight: number;
}

/**
 * 坐标约定：与 Cocos 一致，原点左下、y 向上。
 * 所以"顶部内边距"对应 y = height - safe.top。
 */
export function layoutHud(framing: Framing, opts: { statusHeight?: number; actionHeight?: number; stickSize?: number } = {}): HudLayout {
  const statusHeight = opts.statusHeight ?? 96;
  const actionHeight = opts.actionHeight ?? 120;
  const stickSize = opts.stickSize ?? 240;
  const { height, width } = framing.viewport;
  const contentTop = height - framing.safe.top;
  const contentBottom = framing.safe.bottom;

  return {
    status: { x: 0, y: contentTop - statusHeight, width, height: statusHeight },
    stick: { x: 0, y: contentBottom + 24, width: stickSize, height: stickSize },
    actionBar: {
      // 靠右放，别和左下摇杆区叠在一起（真机上叠了就会抢触摸）
      x: Math.max(stickSize + 24, width - 480 - 24),
      y: contentBottom + 24,
      width: 480,
      height: actionHeight,
    },
    contentHeight: Math.max(0, contentTop - contentBottom),
  };
}

/** 给验收用：真机上"刘海不遮 HUD"的判定就是这两个数是否都 >= 0 */
export function verifyLayout(framing: Framing, layout: HudLayout, height: number): { pass: boolean; problems: string[] } {
  const problems: string[] = [];
  const topGap = height - framing.safe.top - (layout.status.y + layout.status.height);
  if (topGap < 0) problems.push(`status HUD 被刘海压住 ${Math.abs(topGap)}`);
  if (layout.stick.y < framing.safe.bottom) problems.push('摇杆区侵入底部安全区');
  if (layout.status.y + layout.status.height < framing.safe.bottom) problems.push('状态条压到底部安全区');
  return { pass: problems.length === 0, problems };
}
