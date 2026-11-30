/**
 * 引擎侧唯一入口：把平台层算出来的数字塞进节点，再把 L2 的史书页挂上去。
 * 规则：这个文件里不写业务规则——设分辨率、起平台栈、接生命周期、交棒给 SheetMount。
 */

import { _decorator, Component, view, ResolutionPolicy, game, Game } from 'cc';
import {
  createStack,
  GameConfigShape,
  PlatformStack,
  makeConfigLoader,
  DESIGN,
} from './platform/index';
import { startRunFlow } from './run/RunFlow';
import { openCodexView } from './run/CodexView';
import { deserialize, serialize, rewrittenCount, type Codex } from '../archive/core/codex';

const { ccclass } = _decorator;

/** 史库存档键：一局的采信结果写回这里，下一局读到的是改写后的史库 */
const CODEX_KEY = 'shuobei.codex.v1';


/** 包内兜底配置：广告位 id 填在抖音后台后写进 resources/config/game_config.json */
const FALLBACK_CONFIG: GameConfigShape = {
  version: 'v0.1',
  ad: { unitIds: { revive: '', double: '', weapon: '' }, perRunLimit: 3, perDayLimit: 12 },
  track: { endpoint: '', batchSize: 12 },
  tuning: { enemyPeak: 120 },
};

@ccclass('Boot')
export class Boot extends Component {
  private stack: PlatformStack | null = null;
  /** 当前这一局的 runId：RunFlow 开局时报上来，埋点用它把 node_copy 与 run_end 串成同一局 */
  private currentRunId = '-';

  onLoad(): void {
    // 设计分辨率写死在这里，不依赖编辑器里的工程设置，换台电脑也不会变
    view.setDesignResolutionSize(DESIGN.width, DESIGN.height, ResolutionPolicy.FIXED_WIDTH);

    this.stack = createStack(globalThis as any, FALLBACK_CONFIG);
    const { platform, framing, degradeMessage } = this.stack;

    console.log('[boot] ' + degradeMessage);
    console.log(`[boot] safe top=${framing.safe.top.toFixed(1)} bottom=${framing.safe.bottom.toFixed(1)} viewport=${framing.viewport.width}x${framing.viewport.height}`);

    this.stack.ads.startRun();
    this.stack.tracker.track('run_start', { run: 1, scene: 'boot' });

    void this.loadConfig();

    // 一级循环：一格一仗 + 一格一裁断 → 战报 → 史书页（规则在 archive/core，战斗在 run/Battle）
    const codex = this.loadCodex();
    console.log(`[boot] codex 载入 revision=${codex.revision} 已改=${rewrittenCount(codex)}`);
    startRunFlow(this.node, {
      codex,
      onOpenCodex: (codex) => {
        console.log(`[boot] 开史库 revision=${codex.revision} 条数=${codex.entries.length}`);
        openCodexView(this.node, codex);
      },
      onRunStart: (runId) => {
        this.currentRunId = runId;
        this.stack?.tracker.track('run_start', { runId });
        console.log(`[boot] 开局 runId=${runId}`);
      },
      onPick: (pick, cellNo, battle) => {
        this.stack?.tracker.track('node_copy', {
          runId: this.currentRunId,
          nodeId: `c${cellNo}`,
          cell: cellNo,
          pick,
          outcome: battle?.outcome ?? 'none',
        });
      },
      onFinish: (picks, battle, codexNext, runResult) => {
        const rumors = picks.filter((p) => p.pick === 'rumor').length;
        this.stack?.tracker.track('run_end', {
          runId: runResult?.runId ?? this.currentRunId,
          nodeCopyCount: runResult?.nodeCopyCount ?? picks.length,
          cells: picks.length,
          rumors,
          troop: battle.troop,
          casualties: battle.casualties,
          bossDown: battle.bossDown,
        });
        console.log(
          `[boot] run_end runId=${runResult?.runId ?? '-'} 记名点=${runResult?.nodeCopyCount ?? picks.length} cells=${picks.length} rumors=${rumors} troop=${battle.troop} lost=${battle.casualties} great=${battle.great} win=${battle.win} loss=${battle.loss}`,
        );
        this.saveCodex(codexNext);
      },
    });
    console.log('[boot] run flow started');

    game.on(Game.EVENT_HIDE, this.onHide, this);
  }

  onDestroy(): void {
    game.off(Game.EVENT_HIDE, this.onHide, this);
  }

  private onHide(): void {
    void this.stack?.tracker.onHide();
  }

  private async loadConfig(): Promise<void> {
    if (!this.stack) return;
    const loader = makeConfigLoader(this.stack.platform.storage, FALLBACK_CONFIG, {
      // 远程地址由 L3 运维放到 CDN 后填这里；空串时直接走包内，不让首屏等网络
      remoteUrl: '',
      validate: undefined,
    });
    const loaded = await loader.load();
    console.log(`[boot] config source=${loaded.source} problems=${loaded.problems.length}`);
    if (loaded.value.ad) this.stack.ads.applySettings({ unitIds: loaded.value.ad.unitIds as any, perRunLimit: loaded.value.ad.perRunLimit, perDayLimit: loaded.value.ad.perDayLimit });
  }

  /**
   * 读档走 L2 自己的 serialize/deserialize：只存状态、id 对不上就丢、JSON 坏了回正本。
   * 不自己编字段校验——那份脏档判断他们已经测过 60 项单测。
   */
  private loadCodex(): Codex {
    const raw = this.stack?.platform.storage.get(CODEX_KEY);
    return deserialize(typeof raw === 'string' ? raw : null);
  }

  private saveCodex(codex: Codex): void {
    try {
      this.stack?.platform.storage.set(CODEX_KEY, serialize(codex));
      console.log(`[boot] codex 已落盘 revision=${codex.revision} 已改=${rewrittenCount(codex)}`);
    } catch (e) {
      console.warn('[boot] 史库落盘失败', e);
    }
  }
}



