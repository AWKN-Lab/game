/**
 * 小游戏入口：把 tt 交给 bootGame，并把结果摊到全局，便于真机上点按钮或控制台核对。
 * 这一份不碰 DOM，编译成 CommonJS 后由 tools/pack-minigame.mjs 打成单文件 game.js。
 */
import { bootGame, type BootOptions, type BootResult } from './tgame.ts';

export async function start(tt: unknown, opts: BootOptions = {}): Promise<BootResult> {
  if (!tt) throw new Error('没有 tt：小游戏入口必须在 tt 环境里跑');
  const result = await bootGame(tt as never, opts);
  (globalThis as Record<string, unknown>)['__shuobei'] = {
    page: result.page,
    canvas: result.canvas,
    family: result.family,
    renderMs: result.renderMs,
    saveState: result.saveState,
    shareState: result.shareState,
    saveNow: result.saveNow,
    shareNow: result.shareNow,
  };
  return result;
}
