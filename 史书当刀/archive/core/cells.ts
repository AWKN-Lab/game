/**
 * A-01 记事格模型：12 格、四种状态、来源标记。
 * 同时承载 12 个战事节点的档案/目击正文（切片与引擎共用）。
 */
import {
  CELL_COUNT,
  type Cell,
  type CellKind,
  type PickKind,
  type SourceTag,
} from './types.ts';

export interface RumorSeed {
  /** 采信后改写的史库词条 */
  codexId: string;
  text: string;
}

export interface CellSeed {
  no: number;
  title: string;
  /** 军府档案（官方口径） */
  archive: string;
  /** 随军目击（亲见亲闻） */
  witness: string;
  /** 该格是否带可采信的传闻（8 格带，即双源事件） */
  rumor: RumorSeed | null;
}

export const CELL_SEEDS: CellSeed[] = [
  {
    no: 1,
    title: '出师之日',
    archive: '承平二十七年九月，镇北将军裴峙受诏出朔北，发兵一万二千，辎重三千车。',
    witness: '城南誓师，旗是新的，鼓破了两面。将军喝了三碗酒才开口。',
    rumor: null,
  },
  {
    no: 2,
    title: '前锋中伏',
    archive: '先锋营韩烈部于狼胥口遇伏，力战，斩首二百，营溃。',
    witness: '韩烈死的时候马还站着。伏兵是从沟里出来的，等了很久。',
    rumor: {
      codexId: 'hanlie',
      text: '前锋营并未中伏，是将军遣他去送死——他看过粮册上的亏空。',
    },
  },
  {
    no: 3,
    title: '断粮三日',
    archive: '军至黑水，转输不继，士卒日食一升，三日而粮至。',
    witness: '第三天有人煮皮带。粮车到的时候，没有人欢呼。',
    rumor: {
      codexId: 'zhuanshushi',
      text: '粮车根本没来。转输使把军粮卖给了白草堡的商人，账上记作霉烂。',
    },
  },
  {
    no: 4,
    title: '夜袭狼胥营',
    archive: '夜袭狼胥营，焚其积粟，斩获三百，我军伤亡八十。',
    witness: '火起时风向变了。烧掉的那一半，是我们自己的粮。',
    rumor: {
      codexId: 'yexi',
      text: '所焚是空营，斩获三百出自行营书手，一夜之间添上去的。',
    },
  },
  {
    no: 5,
    title: '副将战殁',
    archive: '副将段承业于合围前战殁，追赠云骑尉，恤绢百匹。',
    witness: '段承业是被自己人的箭射中的。他倒下时还在喊向左。',
    rumor: {
      codexId: 'duanchengye',
      text: '那一箭来得太准。段承业不死，战后论功便没有别人的份。',
    },
  },
  {
    no: 6,
    title: '民堡开关',
    archive: '白草堡民户献粮二千石，开堡迎师，堡正受赏。',
    witness: '堡里先死了十几个人，才决定开门。门开时，堡墙上还有血。',
    rumor: {
      codexId: 'baicaobao',
      text: '堡门是被柴堆逼开的。献粮之名，是破堡之后补记的。',
    },
  },
  {
    no: 7,
    title: '黑水暴涨',
    archive: '黑水暴涨，桥断，军三日不得渡，搭浮梁而过。',
    witness: '水里冲下来的是上游的房梁，还有半扇门。',
    rumor: null,
  },
  {
    no: 8,
    title: '合围之日',
    archive: '铁门谷合围成，狼胥部尽没，俘四千。',
    witness: '谷口太窄，他们挤在一起，后头的人还在往前推。',
    rumor: {
      codexId: 'tiemengu',
      text: '围没有合。缺口放走了千余骑，走的是谁家的亲眷，无人敢录。',
    },
  },
  {
    no: 9,
    title: '生擒郁律',
    archive: '生擒狼胥俟斤郁律，槛送京师，边患遂平。',
    witness: '他手上没有刀茧。被按住的时候，他问我们有没有吃的。',
    rumor: {
      codexId: 'yulü',
      text: '槛车里的人不是郁律。真的俟斤半个月前就带着三百骑走了。',
    },
  },
  {
    no: 10,
    title: '论功',
    archive: '叙功：裴峙首功，进爵朔北侯；诸将依次受赏。',
    witness: '念名字念到一半，底下有人在笑。笑声很短。',
    rumor: {
      codexId: 'shougong',
      text: '首功该是韩烈的。人死了，证也就断了，功便归了活着的将军。',
    },
  },
  {
    no: 11,
    title: '军中立碑',
    archive: '军中立碑，铭「朔北定」，碑阴刻阵亡将士四千一百二十二人。',
    witness: '碑阴的字刻得很浅。第二年就有人说，那是雨蚀的。',
    rumor: null,
  },
  {
    no: 12,
    title: '班师',
    archive: '十一月，大军班师入京，献俘太庙，改元在议。',
    witness: '入城那天下雨。俘虏走在前面，我们走在后面，没有人看我们。',
    rumor: null,
  },
];

/** 每局 12 格，初始全空 */
export function createBlankCells(seeds: CellSeed[] = CELL_SEEDS): Cell[] {
  if (seeds.length !== CELL_COUNT) {
    throw new Error(`记事格应为 ${CELL_COUNT} 格，实为 ${seeds.length}`);
  }
  return seeds.map((s) => ({
    no: s.no,
    title: s.title,
    kind: 'blank' as const,
    source: null,
    text: '',
    eventId: null,
  }));
}

export function findSeed(no: number, seeds: CellSeed[] = CELL_SEEDS): CellSeed {
  const seed = seeds.find((s) => s.no === no);
  if (!seed) throw new Error(`没有第 ${no} 格`);
  return seed;
}

/** 填入一格：状态与来源标记同时落定，正文随来源而变。 */
export function fillCell(
  cells: Cell[],
  no: number,
  kind: CellKind,
  source: SourceTag | null,
  text: string,
  eventId: string | null = null,
): Cell[] {
  return cells.map((c) =>
    c.no === no
      ? { no: c.no, title: c.title, kind, source, text, eventId }
      : c,
  );
}

export function countByKind(cells: Cell[], kind: Cell['kind']): number {
  return cells.filter((c) => c.kind === kind).length;
}

/** 一次裁断 → 一格的状态、来源、正文（双源事件与普通格共用） */
export function resolveSeed(
  seed: CellSeed,
  pick: PickKind,
  eventId: string | null = null,
): { kind: CellKind; source: SourceTag | null; text: string; eventId: string | null } {
  switch (pick) {
    case 'dual':
      return { kind: 'dual', source: 'archive', text: seed.archive, eventId };
    case 'archiveOnly':
      return { kind: 'single', source: 'archive', text: seed.archive, eventId };
    case 'witness':
      return { kind: 'single', source: 'witness', text: seed.witness, eventId };
    case 'rumor':
      if (!seed.rumor) throw new Error(`第 ${seed.no} 格没有可采信的传闻`);
      return { kind: 'rumor', source: 'rumor', text: seed.rumor.text, eventId };
    case 'blank':
      return { kind: 'blank', source: null, text: '', eventId };
  }
}
