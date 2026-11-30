/** 史书页的字体栈与墨色：HTML 版、节点对照版共用一份，免得两边调色跑偏。 */
export const FONT =
  '"ShuobeiKai", "Songti SC", "Source Han Serif SC", "Noto Serif SC", "SimSun", serif';

/**
 * 字体纵向度量，取自字源 simkai.ttf（unitsPerEm 256 / hhea 220,−36 / lineGap 36）。
 * 引擎里 Label 只能按 TOP/CENTER/BOTTOM 对齐，没有 BASELINE 对齐这一项
 * （Cocos 3.8 文档：Vertical Align 只有 TOP、CENTER、BOTTOM），
 * 所以节点框要自己按 ascent 摆：框顶 = 基线 + ascentPx，框底 = 框顶 − 行高。
 * 若真机上目视发现整体偏零点几字，只校 ascentRatio 这一个常数。
 */
export const FONT_METRICS = {
  unitsPerEm: 256,
  ascender: 220,
  descender: -36,
  lineGap: 36,
  ascentRatio: 220 / 256,
  descentRatio: 36 / 256,
};

export const THEME = {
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
