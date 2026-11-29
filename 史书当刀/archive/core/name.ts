/**
 * A-10 玩家姓名落款：2–6 字，空输入走默认库，越界截断，可跳过。
 * 姓名随局写入长图落款，不上传、不入史库正文。
 */
export const NAME_MIN = 2;
export const NAME_MAX = 6;

export const DEFAULT_NAMES = [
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
] as const;

export type NameSource = 'input' | 'default' | 'skipped';

export interface ResolvedName {
  name: string;
  source: NameSource;
}

export const SKIPPED_NAME = '佚名';

export function pickDefaultName(rng: () => number): string {
  const idx = Math.floor(rng() * DEFAULT_NAMES.length);
  return DEFAULT_NAMES[Math.min(idx, DEFAULT_NAMES.length - 1)] ?? DEFAULT_NAMES[0];
}

/** 去空白、按字数截断；不成名（0–1 字）走默认库 */
export function resolveName(raw: string, rng: () => number): ResolvedName {
  const cleaned = raw.replace(/\s+/g, '');
  if (cleaned.length === 0) {
    return { name: pickDefaultName(rng), source: 'default' };
  }
  if (cleaned.length < NAME_MIN) {
    return { name: pickDefaultName(rng), source: 'default' };
  }
  const name = Array.from(cleaned).slice(0, NAME_MAX).join('');
  return { name, source: 'input' };
}

export function skipName(): ResolvedName {
  return { name: SKIPPED_NAME, source: 'skipped' };
}

export function isNameValid(name: string): boolean {
  const n = Array.from(name).length;
  return n >= NAME_MIN && n <= NAME_MAX;
}
