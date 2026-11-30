/**
 * A-05 异闻卡池 12 张：三选一必含 1 张传闻。
 * 抽法：先从传闻卡里取 1 张，再从其余 11 张里取 2 张。
 * 这样三角必然有传闻，不会三张都是附卷、让这一手白抽。
 */
export type CardType = 'rumor' | 'annex';

export interface EventCard {
  id: string;
  title: string;
  text: string;
  type: CardType;
  /** 传闻卡可改写的史库词条；附卷为 null */
  codexId: string | null;
}

export const CARD_POOL: EventCard[] = [
  {
    id: 'c01',
    title: '换过的衣裳',
    text: '夜里有人说，段副将的尸首换过一身衣裳。',
    type: 'rumor',
    codexId: 'duanchengye',
  },
  {
    id: 'c02',
    title: '三层钉',
    text: '辎重车里有一只空棺，钉了三层。',
    type: 'rumor',
    codexId: null,
  },
  {
    id: 'c03',
    title: '会说我们话的孩子',
    text: '俘口里有个孩子，会说我们的话，说得比我们还软。',
    type: 'rumor',
    codexId: 'fukou',
  },
  {
    id: 'c04',
    title: '帐中算盘',
    text: '将军帐中夜夜有算盘声，值夜的人说，从没见灯。',
    type: 'rumor',
    codexId: 'peizhi',
  },
  {
    id: 'c05',
    title: '洗过的旗',
    text: '铁门谷里捡到一面我们的旗，洗得很干净。',
    type: 'rumor',
    codexId: 'tiemengu',
  },
  {
    id: 'c06',
    title: '未填的恤单',
    text: '医官的药箱底压着一叠恤单，名字都没填。',
    type: 'rumor',
    codexId: 'yiguan',
  },
  {
    id: 'c07',
    title: '井底两块印',
    text: '白草堡的井里捞上来两块印，字被人磨掉了。',
    type: 'rumor',
    codexId: 'baicaobao',
  },
  {
    id: 'c08',
    title: '烧了一夜的册子',
    text: '班师前夜，有人烧了一整屋的册子，烧到天亮。',
    type: 'rumor',
    codexId: 'liangce',
  },
  {
    id: 'c09',
    title: '旧档·雪',
    text: '军府旧档：承平二十二年，朔北大雪，马死三千。',
    type: 'annex',
    codexId: 'mazheng',
  },
  {
    id: 'c10',
    title: '旧档·请市',
    text: '军府旧档：二十四年，狼胥请市，议未决。',
    type: 'annex',
    codexId: 'langxu',
  },
  {
    id: 'c11',
    title: '旧档·堰',
    text: '军府旧档：二十五年，黑水堰成，工费出于军饷。',
    type: 'annex',
    codexId: 'heishui',
  },
  {
    id: 'c12',
    title: '旧档·置史官',
    text: '军府旧档：二十六年，置史官一员，例给笔墨。',
    type: 'annex',
    codexId: 'shiguan',
  },
];

export const CARD_COUNT = CARD_POOL.length;

/** mulberry32：给切片与测试一个可复现的随机源 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 洗牌：Fisher–Yates，随机源可注入 */
export function shuffle<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j] as T;
    arr[j] = tmp as T;
  }
  return arr;
}

/**
 * 三选一：必含且只含 1 张传闻，另两张从附卷里取。
 * 不按「先随便抽三张、再补一张传闻」来做——那样一本 12 张的池，
 * 三角里常出现两三张传闻，传闻扣分就会被抽牌运气左右。
 */
export function drawThree(rng: () => number, pool: EventCard[] = CARD_POOL): EventCard[] {
  const rumors = pool.filter((c) => c.type === 'rumor');
  const annex = pool.filter((c) => c.type !== 'rumor');
  if (rumors.length === 0) throw new Error('卡池里没有传闻卡');
  if (annex.length < 2) throw new Error('附卷不足两张，凑不成三选一');
  const rumorPick = rumors[Math.floor(rng() * rumors.length)] as EventCard;
  const two = shuffle(annex, rng).slice(0, 2);
  return shuffle([rumorPick, ...two], rng);
}

export function countRumorCards(cards: EventCard[]): number {
  return cards.filter((c) => c.type === 'rumor').length;
}
