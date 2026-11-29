// B-07 经验、升级、三选一（25 次占位）。
// L1 只实做主武器「围三阙一」+ 通用词条 + 传闻卡的即时效果；
// 火攻／乡勇／连弩三把武器留给 L1 之后，这里不假装已经做完。
namespace L1 {
  export interface BuildCtx {
    cfg: GameConfig;
    player: Player;
    dmg: DamageModel;
    weaponLv: number;
    netR: number;
    atkMul: number;
    moveMul: number;
    extraLives: number;
    rumorsUsed: number;
    cells: Cells;
    rumors: RumorCfg[];
    bossHpMul: number;
    bossDelay: number;
    preview: boolean;
    allySpawn(): void;
    clearScreen(): void;
    announce(s: string): void;
  }

  const CARD_BODY = [
    "身后留缺口，怪往缺口挤",
    "缺口加宽，聚拢更快",
    "阙口带缓速，边沿更利",
    "收网瞬间追加一次收割",
    "再开第二个阙口",
    "阙合：双阙闭合，三倍收割"
  ];

  /** 传闻卡 id → 即时效果。L1 没有碎片/史库，两张卡只做占位折算，不假装生效。 */
  const RUMOR_EFFECT: { [id: string]: string } = {
    yuan_night: "ally",
    prison_poem: "atk",
    yidai_zhao: "life",
    he_ding_xue: "life",
    six_names: "sixbuffs",
    tianjin_review: "preview",
    lao_foye: "clear",
    kang_saint: "poolup",
    four_nations: "bosshp",
    zhao_xin: "shards",
    zhenfei_well: "heal",
    lou_ke: "bossdelay"
  };

  export class LevelUp {
    xp = 0;
    level = 1;
    need: number;
    cum = 0;
    pending = 0;
    cards: Card[] | null = null;
    picked: string[] = [];
    /** 升级时点（秒），验收用 */
    marks: number[] = [];
    t = 0;

    constructor(cfg: GameConfig) {
      this.need = xpNeed(cfg, 1);
    }

    reset(cfg: GameConfig): void {
      this.xp = 0; this.level = 1; this.cum = 0; this.pending = 0;
      this.cards = null; this.picked = []; this.marks = [];
      this.need = xpNeed(cfg, 1);
      this.t = 0;
    }

    addXp(n: number, cfg: GameConfig, now: number): void {
      this.xp += n;
      while (this.xp >= this.cum + this.need) {
        this.level += 1;
        this.cum += this.need;
        this.need = xpNeed(cfg, this.level);
        this.pending += 1;
        this.marks.push(Math.round(now * 10) / 10);
      }
    }

    /** 三选一：武器 > 半径 > 攻速 > 笔锋 > 移速 > 回血 > 免死；必带一张传闻卡。 */
    roll(build: BuildCtx, rng: Rng): Card[] {
      const list: Card[] = [];
      if (build.weaponLv < 6) {
        list.push({
          type: "weapon", lv: build.weaponLv + 1,
          title: "围三阙一 Lv" + (build.weaponLv + 1),
          body: CARD_BODY[build.weaponLv] || ""
        });
      }
      if (build.netR < TUNE.net.rMax - 0.5) {
        list.push({ type: "radius", title: "阙口 +8%", body: "收网半径变大，能兜住更多；上限 340" });
      }
      if (build.atkMul < 2.95) {
        list.push({ type: "attack", stat: "atk", title: "袖手 +12% 攻速", body: "收网更频，手不必快；上限 3.0×" });
      }
      if (build.dmg.powerMul < 1.32) {
        list.push({ type: "attack", stat: "dmg", title: "笔锋 +10%", body: "每次收网更狠，一步不退；上限 1.33×" });
      }
      if (build.moveMul < 1.19) {
        list.push({ type: "move", stat: "move", title: "快步 +8%", body: "退得更快，缺口更好用" });
      }
      list.push({ type: "heal", title: "静气", body: "回血 25%，八分钟里最实在的一张" });
      if (build.extraLives < 1) {
        list.push({ type: "life", title: "留一手", body: "免死一次，血回一半" });
      }

      // 洗牌
      for (let i = list.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const tmp = list[i]; list[i] = list[j]; list[j] = tmp;
      }
      const picks = list.slice(0, 2);

      // 传闻卡必在其中：它是 L1 与 L2 之间的那根线，不能让玩家一局都见不到
      const rc = build.rumors[build.rumorsUsed % build.rumors.length];
      picks.push({
        type: "rumor", title: rc.name,
        body: "即时生效：" + rc.gain,
        rumor: rc, effect: RUMOR_EFFECT[rc.id] || "heal"
      });
      // 三张顺序再打乱，但传闻卡留在第三张的习惯不保留——打乱更有「抽」的感觉
      for (let i = picks.length - 1; i > 0; i--) {
        const j = rng.int(i + 1);
        const tmp = picks[i]; picks[i] = picks[j]; picks[j] = tmp;
      }
      return picks;
    }

    apply(card: Card, build: BuildCtx): void {
      this.picked.push(card.title);
      if (card.type === "weapon") {
        build.weaponLv = card.lv;
      } else if (card.type === "radius") {
        build.netR = Math.min(TUNE.net.rMax, build.netR * 1.08);   // 乘法，不加法（坑 #4）
      } else if (card.type === "attack") {
        if (card.stat === "dmg") {
          build.dmg.powerMul = Math.min(1.33, build.dmg.powerMul + 0.10);
        } else {
          build.atkMul = Math.min(3.0, build.atkMul + 0.12);
        }
      } else if (card.type === "move") {
        build.moveMul = Math.min(1.2, build.moveMul + 0.08);
      } else if (card.type === "heal") {
        build.player.heal(0.25);
      } else if (card.type === "life") {
        build.extraLives += 1;
        build.player.extraLives = build.extraLives;
      } else if (card.type === "rumor") {
        build.rumorsUsed += 1;
        // 证：传闻占掉一格空白（传闻 0.5 分），空页不能凭空多出分
        if (build.cells.blank > 0) {
          build.cells.rumor = Math.min(12, build.cells.rumor + 1);
          build.cells.blank -= 1;
        }
        this.applyRumor(card, build);
      }
    }

    private applyRumor(card: Card, build: BuildCtx): void {
      const eff = card.effect || "heal";
      const p = build.player;
      if (eff === "ally") build.allySpawn();
      else if (eff === "atk") build.atkMul = Math.min(3.2, build.atkMul + 0.15);
      else if (eff === "life") { build.extraLives += 1; p.extraLives = build.extraLives; }
      else if (eff === "sixbuffs") {
        build.dmg.powerMul = Math.min(1.40, build.dmg.powerMul + 0.05);
        build.atkMul = Math.min(3.2, build.atkMul + 0.05);
        build.moveMul = Math.min(1.24, build.moveMul + 0.03);
        p.heal(0.10);
      }
      else if (eff === "preview") build.preview = true;
      else if (eff === "clear") build.clearScreen();
      else if (eff === "poolup") { if (build.weaponLv < 6) build.weaponLv += 1; }
      else if (eff === "bosshp") build.bossHpMul *= 0.8;
      else if (eff === "shards") build.dmg.powerMul = Math.min(1.40, build.dmg.powerMul + 0.08);
      else if (eff === "heal") p.heal(0.30);
      else if (eff === "bossdelay") build.bossDelay += 15;
      build.announce("采信：" + card.title + " · 证 −1");
    }
  }
}
