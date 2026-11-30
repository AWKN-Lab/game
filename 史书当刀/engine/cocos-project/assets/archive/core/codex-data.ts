/**
 * A-11 史库词条数据：60 条体例，双版本（正本 / 传闻）。
 * 六十条正文已齐（人物、地名、建制、军务、掌故五类各有其数）；
 * 「待校勘」机制保留在 codex.ts 里，供日后加新条目时先用灰态占位。
 */
export type CodexCategory = '人物' | '地名' | '建制' | '军务' | '掌故';

export interface CodexSeed {
  id: string;
  title: string;
  category: CodexCategory;
  /** 正本正文 */
  canon: string;
  /** 传闻正文：采信传闻后替换正本 */
  rumor: string;
}

export interface PendingSeed {
  id: string;
  title: string;
  category: CodexCategory;
}

export const CODEX_SEEDS: CodexSeed[] = [
  {
    id: 'peizhi',
    title: '镇北将军 裴峙',
    category: '人物',
    canon: '镇北将军，承平二十一年受节，治朔北九年，修堡十二，练骑三千。',
    rumor: '军中传其早年转输失期，以舅氏之荫得免。朔北这一仗，是他自己求来的。',
  },
  {
    id: 'hanlie',
    title: '先锋校尉 韩烈',
    category: '人物',
    canon: '先锋折冲校尉。狼胥口遇伏，力战而死，斩首二百。',
    rumor: '三通鼓后无援，援军在半里外待命。他死前看过粮册上的亏空。',
  },
  {
    id: 'zhuanshushi',
    title: '转输使',
    category: '建制',
    canon: '掌朔北转输，三年无失期。断粮三日，因黑水桥断，非其罪。',
    rumor: '以霉烂之名，将二千石军粮售于白草堡商人。账册有两本。',
  },
  {
    id: 'yexi',
    title: '夜袭狼胥营',
    category: '军务',
    canon: '夜袭狼胥营，焚其积粟，斩获三百，我军伤亡八十。',
    rumor: '所焚是空营。斩获之数出自行营书手，一夜之间添了三百级。',
  },
  {
    id: 'duanchengye',
    title: '副将 段承业',
    category: '人物',
    canon: '副将。合围前战殁，追赠云骑尉，恤绢百匹。',
    rumor: '中箭于阵后，箭自本阵来。同袍皆讳言此事。',
  },
  {
    id: 'baicaobao',
    title: '白草堡',
    category: '地名',
    canon: '堡正献粮二千石，开堡迎师，受赏。',
    rumor: '堡门是被柴堆逼开的。献粮之名，破堡之后追记。',
  },
  {
    id: 'tiemengu',
    title: '铁门谷之围',
    category: '军务',
    canon: '合围成，狼胥部尽没，俘四千。',
    rumor: '谷口有缺，千余骑脱走，皆军中亲眷。',
  },
  {
    id: 'yulü',
    title: '俟斤 郁律',
    category: '人物',
    canon: '生擒狼胥俟斤郁律，槛送京师，边患遂平。',
    rumor: '槛中非郁律。真俟斤半月前率三百骑西去。',
  },
  {
    id: 'shougong',
    title: '首功之争',
    category: '掌故',
    canon: '叙功：裴峙首功，进爵朔北侯，诸将依次受赏。',
    rumor: '首功当属韩烈。人死证断，功归生者。',
  },
  {
    id: 'shiguan',
    title: '随军史官',
    category: '建制',
    canon: '军置史官一员，随营记事，日录十二格，战罢封册。',
    rumor: '史官所录先送军府过目。过目之后，方入封册。',
  },
  {
    id: 'junfu',
    title: '军府记事',
    category: '建制',
    canon: '军府日录，以时辰为序，有印。',
    rumor: '记事有正副两本，副本不示人。',
  },
  {
    id: 'yichuan',
    title: '驿传',
    category: '建制',
    canon: '朔北驿十二，马二百四十匹，昼夜行三百里。',
    rumor: '驿马多为将府私用。急报三日到京，是换了七次马。',
  },
  {
    id: 'fengsui',
    title: '烽燧',
    category: '军务',
    canon: '沿边烽燧十九座，举火为号，三烽至镇。',
    rumor: '烽燧常年不举。举则报平安，不报敌。',
  },
  {
    id: 'mazheng',
    title: '马政',
    category: '军务',
    canon: '军马八千，岁毙一成，补以互市。',
    rumor: '马籍虚报三成，空额之粮入私仓。',
  },
  {
    id: 'junxie',
    title: '军械',
    category: '军务',
    canon: '弓六千张，箭二十万，甲四千副。',
    rumor: '甲多朽，箭镞卷。库吏以旧器充新，余者售于随军商。',
  },
  {
    id: 'liangce',
    title: '粮册',
    category: '军务',
    canon: '日食一升，万人日需百石，月计三千石。',
    rumor: '一日两记，晨册与暮册不合，差四百石。',
  },
  {
    id: 'yangong',
    title: '验功',
    category: '军务',
    canon: '斩首验左耳，三人同验，乃入册。',
    rumor: '耳可买。白草堡一带，一耳值钱二十文。',
  },
  {
    id: 'xudian',
    title: '恤典',
    category: '建制',
    canon: '阵殁者恤绢百匹，免其家三年赋。',
    rumor: '恤绢只发七成，余者折钱，钱又折半。',
  },
  {
    id: 'qihao',
    title: '旗号',
    category: '军务',
    canon: '将旗黑，营旗赤，夜以火代。',
    rumor: '合围之日将旗误举，两营自相攻，死者不录。',
  },
  {
    id: 'yuegong',
    title: '乐工',
    category: '掌故',
    canon: '军有乐工十二，吹角为号。',
    rumor: '乐工随将于帐中。号角之数，随其喜怒。',
  },
  {
    id: 'yiguan',
    title: '医官',
    category: '建制',
    canon: '医官四员，药自京领，月验一次。',
    rumor: '药多陈腐，重伤者十不存三。医官所录，死者记作「送还」。',
  },
  {
    id: 'suijunshang',
    title: '随军商',
    category: '掌故',
    canon: '商贾随军，鬻盐布，官抽其半。',
    rumor: '盐中掺沙，布以纸衬。官抽其半，商亦得其半。',
  },
  {
    id: 'fukou',
    title: '俘口',
    category: '建制',
    canon: '俘四千，壮者役，老者遣，幼者收养。',
    rumor: '俘口之数虚，实不及半。所遣者多死于道。',
  },
  {
    id: 'shishu',
    title: '誓书',
    category: '掌故',
    canon: '出师之日，将士誓于旗下，书血为证。',
    rumor: '誓书由书手代书，血取于彘。',
  },
  {
    id: 'xiwen',
    title: '檄文',
    category: '掌故',
    canon: '檄告朔北，数狼胥十罪，词严。',
    rumor: '檄文三易其稿：初稿言和，中稿言守，末稿言战。',
  },
  {
    id: 'beiming',
    title: '碑铭',
    category: '掌故',
    canon: '碑铭「朔北定」，碑阴刻阵亡四千一百二十二人。',
    rumor: '碑阴之数较册少四百。刻工言，石面不够。',
  },
  {
    id: 'kanyan',
    title: '勘验',
    category: '建制',
    canon: '战罢勘验，由军府、监军、史官三处会同。',
    rumor: '勘验常缺监军。史官一人，签三处之名。',
  },
  {
    id: 'heishui',
    title: '黑水',
    category: '地名',
    canon: '黑水出朔北，秋涨，桥三毁三修。',
    rumor: '上游有堰，堰成于战前。不是天灾。',
  },
  {
    id: 'langxu',
    title: '狼胥部',
    category: '地名',
    canon: '游牧于朔北之北，以掠为生，屡降屡叛。',
    rumor: '去年请市，不许。掠边之举，始于饥。',
  },
  {
    id: 'shuobei',
    title: '朔北镇',
    category: '地名',
    canon: '承平十四年置，辖堡十二，兵一万二千。',
    rumor: '镇治三迁，皆因水。迁治之费，出于军饷。',
  },
  {
    id: 'hequ',
    title: '河渠志',
    category: '建制',
    canon: '朔北河渠七，灌田千顷，岁修以民夫。',
    rumor: '渠成三年而废。废处皆屯田：修渠之名，圈地之实。',
  },
  {
    id: 'huoqi',
    title: '火器图',
    category: '军务',
    canon: '军有火器三百具，火药岁领千斤，专守堡。',
    rumor: '试放十具，炸三具。库中火药，一半是沙。',
  },
  {
    id: 'xingye',
    title: '星野考',
    category: '掌故',
    canon: '朔北属毕宿，分野在燕，占候以北斗。',
    rumor: '占候官报星吉。同一夜，他将见彗。两纸并存，取吉者入册。',
  },
  {
    id: 'gongfu',
    title: '贡赋表',
    category: '建制',
    canon: '朔北岁贡马二百、皮千张，折绢输京。',
    rumor: '贡马选其良，余者入私厩。皮张以旧充新，旧皮染而漆之。',
  },
  {
    id: 'xingming',
    title: '刑名志',
    category: '建制',
    canon: '军中刑三：杖、黥、斩，皆须军符。',
    rumor: '先斩后奏者三。符，事后补。补符之日期，写在前一日。',
  },
  {
    id: 'xuanju',
    title: '选举志',
    category: '建制',
    canon: '将校拔于行伍，三年一考，凭功次。',
    rumor: '考簿有「恩荫」一栏，填者十七人。功次一栏，空白者九。',
  },
  {
    id: 'yiwen',
    title: '艺文志',
    category: '掌故',
    canon: '朔北所录诗文四十卷，多出幕府。',
    rumor: '四十卷中，三十卷同一人笔。代人立言，也算一门差事。',
  },
  {
    id: 'fangji',
    title: '方技传',
    category: '人物',
    canon: '方技之士三：医、工、卜，皆隶军府。',
    rumor: '卜者言吉则赏，言凶则逐。三年逐九人，皆言凶者。',
  },
  {
    id: 'lienv',
    title: '列女传',
    category: '人物',
    canon: '朔北列女二十三人，皆守节殉难者。',
    rumor: '二十三人中，半是阵亡者之妻。改嫁者不录，故其数只增不减。',
  },
  {
    id: 'xunli',
    title: '循吏传',
    category: '人物',
    canon: '循吏六人，皆以劝农修堡称。',
    rumor: '六人皆将府姻亲。劝农之田，实为军屯；修堡之役，用戍卒。',
  },
  {
    id: 'kuli',
    title: '酷吏传',
    category: '人物',
    canon: '酷吏二人，以严治堡，盗息。',
    rumor: '盗息，是盗入了军中。名册上一千，多出三百。',
  },
  {
    id: 'youxia',
    title: '游侠传',
    category: '人物',
    canon: '游侠五人，皆以剑闻，尝助官捕盗。',
    rumor: '五人后皆为将府所杀，罪名「聚众」。所聚者，捕盗之旧部。',
  },
  {
    id: 'huozhi',
    title: '货殖志',
    category: '建制',
    canon: '朔北互市三，岁入绢八千匹。',
    rumor: '市税不入军府，入「将府公使」一库。库无籍，只凭手记。',
  },
  {
    id: 'dili',
    title: '地理志',
    category: '地名',
    canon: '朔北三面山，一面临水，隘口四。',
    rumor: '隘口图上只画三。北面小路不载——那条路，走得过马。',
  },
  {
    id: 'gouxu',
    title: '沟洫志',
    category: '地名',
    canon: '沟洫之制，以水限马，深五尺。',
    rumor: '壕深只三尺。上报五尺，余二尺之工料，入了私账。',
  },
  {
    id: 'lvli',
    title: '律历志',
    category: '建制',
    canon: '军历依京历，朔望有差则改。',
    rumor: '出兵之日，历官改朔一日，以便「吉」。改历之权，在将府。',
  },
  {
    id: 'li',
    title: '礼志',
    category: '掌故',
    canon: '出师有礼：告庙、祭旗、犒军。',
    rumor: '告庙之牲，用的是病牛。祭毕，牛入厨，将府当晚食之。',
  },
  {
    id: 'yue',
    title: '乐志',
    category: '掌故',
    canon: '军乐有角、鼓、铙，各若干。',
    rumor: '凯歌之作，成于班师之后。词先有，事后补——补得恰如其分。',
  },
  {
    id: 'yufu',
    title: '舆服志',
    category: '掌故',
    canon: '将以下，服色有等，甲以铁，缨以赤。',
    rumor: '甲色新漆，漆下多旧铁。缨赤，为掩血迹；洗不净的，染深一分。',
  },
  {
    id: 'shihuo',
    title: '食货志',
    category: '建制',
    canon: '朔北岁入粟二十万石，出十七万。',
    rumor: '出入之册不平，余三万石不知所在。三任转输使，皆因此去职。',
  },
  {
    id: 'bing',
    title: '兵志',
    category: '军务',
    canon: '朔北兵一万二千，骑三千，步九千。',
    rumor: '名册一万二千，实数八千。余者食空饷，谓之「虚伍」。',
  },
  {
    id: 'xingfa',
    title: '刑法志',
    category: '建制',
    canon: '军法：失期者斩，盗军资者斩。',
    rumor: '失期三人，皆输赎，赎钱入犒军。斩者一人，是替死者，名不入册。',
  },
  {
    id: 'baiguan',
    title: '百官志',
    category: '建制',
    canon: '镇置将军一、副将二、长史一、参军四。',
    rumor: '参军四员，二员不到镇。俸，照领，领了七年。',
  },
  {
    id: 'houfei',
    title: '后妃传',
    category: '人物',
    canon: '朔北无后妃，唯将府有内眷。',
    rumor: '将府内眷十二人，名在「杂役」册。册上无姓，只记籍贯。',
  },
  {
    id: 'zongshi',
    title: '宗室传',
    category: '人物',
    canon: '宗室遥领朔北者一，不赴镇。',
    rumor: '遥领者岁取镇饷三千石，谓之「汤沐」。镇中无一人见其面。',
  },
  {
    id: 'siyi',
    title: '四夷传',
    category: '地名',
    canon: '四夷在朔北者三：狼胥、乌孙、白狄。',
    rumor: '白狄已内附，册上仍列「夷」。留一个「夷」字，好请一份饷。',
  },
  {
    id: 'ningxing',
    title: '佞幸传',
    category: '人物',
    canon: '将府幸臣二，掌书札。',
    rumor: '书札出二人手，将印亦二人代钤。钤印之时，无人在侧。',
  },
  {
    id: 'huaji',
    title: '滑稽传',
    category: '掌故',
    canon: '军中有优人二，能言，善谑。',
    rumor: '优人因谑及粮册，杖二十，逐。行前一夜，粮册少了一页。',
  },
  {
    id: 'rizhe',
    title: '日者传',
    category: '掌故',
    canon: '日者三人，占出兵之吉。',
    rumor: '三人各占一日。三日皆吉。吉日太多，出兵之日仍是随便挑的。',
  },
  {
    id: 'guice',
    title: '龟策传',
    category: '掌故',
    canon: '军有龟一、蓍一，大事卜之。',
    rumor: '卜得「不利」，再卜，得「吉」。蓍草换了一把，龟仍是那只。',
  },
];

/**
 * 待校勘占位：本版六十条正文已齐，此表留空；机制仍保留，
 * 日后要加新条目又来不及写双版本时，往这里丢一条即可。
 */
export const PENDING_SEEDS: PendingSeed[] = [];
