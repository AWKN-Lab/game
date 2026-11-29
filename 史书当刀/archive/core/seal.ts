/**
 * A-08 印章：四档四印，印文互不重复。
 * 计划 §1.3 的五档里，「疑·偏」不另刻一印——它是「疑」这一档的偏科，
 * 用同一方「阙疑」加一道偏记朱点。这样守住「四档四印」，又不至于让玩家
 * 以为多出了一个新档位。
 */
import type { Tier } from './score.ts';

export type SealId = 'queyi' | 'chengsong' | 'jibang' | 'guzheng';

export interface Seal {
  id: SealId;
  /** 印文，两字，竖排 */
  text: string;
  /** 读法，写在印下 */
  gloss: string;
}

export const SEALS: Record<SealId, Seal> = {
  queyi: { id: 'queyi', text: '阙疑', gloss: '有其事，存其疑' },
  chengsong: { id: 'chengsong', text: '称颂', gloss: '多称其功' },
  jibang: { id: 'jibang', text: '讥谤', gloss: '多录其过' },
  guzheng: { id: 'guzheng', text: '孤证', gloss: '一源独存' },
};

export interface SealMark {
  seal: Seal;
  /** 偏记朱点：只给「疑·偏」 */
  slantMark: boolean;
}

export function sealFor(tier: Tier): SealMark {
  switch (tier) {
    case 'doubt':
      return { seal: SEALS.queyi, slantMark: false };
    case 'doubtSlant':
      return { seal: SEALS.queyi, slantMark: true };
    case 'praise':
      return { seal: SEALS.chengsong, slantMark: false };
    case 'slander':
      return { seal: SEALS.jibang, slantMark: false };
    case 'single':
      return { seal: SEALS.guzheng, slantMark: false };
  }
}

/** 四印印文，用于「不重复」验收 */
export function sealTexts(): string[] {
  return Object.values(SEALS).map((s) => s.text);
}
