// 宿主：竖屏真机包的主循环。Cocos 到位后，这一层整体换成 Cocos 的 Scene/Component，
// 下面的 World / 各系统原样挂载——这是计划 §8「Cocos 装不上」那条降级路径的落点。
namespace L1 {
  export interface Probe {
    world: World;
    stick: Joystick;
    renderer: Renderer;
    restart(mode?: Mode, seed?: number): void;
    step(sec: number, strategy?: string): any;
    result(): RunResult;
    debug(): DebugResult;
    events(): L1Event[];
    runId(): string;
    setEventSink(fn: (e: L1Event) => void): void;
  }

  export function boot(): void {
    const cv = document.getElementById("cv") as HTMLCanvasElement;
    if (!cv) return;
    let qs: URLSearchParams | null = null;
    try { qs = new URLSearchParams(location.search); } catch (e) { qs = null; }
    const get = (k: string) => (qs ? qs.get(k) : null);

    perf.low = get("low") === "1";
    const mode: Mode = get("tutorial") === "1" ? "tutorial" : "main";
    const seed = Number(get("seed") || 1) || 1;

    const world = new World(CONFIG);
    world.reset(seed, mode);
    const renderer = new Renderer(cv);
    renderer.resize();
    const pilot = new AutoPilot();
    const god = get("god") === "1";
    const debug = get("debug") === "1";

    let input: InputHost;
    const restart = (m?: Mode, s?: number) => {
      world.reset(s || seed, m || mode);
      world.player.god = god;
      pilot.reset();
      world.announce("");
    };
    world.player.god = god;

    input = new InputHost(cv, renderer, (p: Vec2) => {
      if (world.cards) {
        for (let i = 0; i < renderer.cardRects.length; i++) {
          const r = renderer.cardRects[i];
          if (p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h) {
            world.pickCard(i);
            return true;
          }
        }
        return true;   // 卡面打开时，点空白也吃掉，避免误走位
      }
      if (world.over) { restart(); return true; }
      return false;
    });

    window.addEventListener("resize", () => renderer.resize());
    window.addEventListener("orientationchange", () => setTimeout(() => renderer.resize(), 60));

    // ?t=300 快进到第 5 分钟，?t=430 直接进 Boss 段（自测用）
    const to = Number(get("t") || 0);
    if (to > 0) {
      pilot.strategy = (get("pick") as any) || "weapon";
      fastForward(world, Math.min(to, world.duration()), pilot);
      pilot.reset();
      // 快进那几百帧是同步跑的一整段，不能算进「单帧更新耗时」的统计
      perf.updateMs.length = 0;
      perf.frameMs.length = 0;
      perf.callsPeak = 0;
      perf.nFrames = 0;
      perf.nSlow45 = 0;
      perf.nSlow60 = 0;
    }

    const STEP = 1 / 60;
    let last = 0, acc = 0;
    // 自适应降级：连续 30 帧掉到 22ms 以上（≈45fps 临界）就自己切低端档，
    // 不等用户按 ?low=1：dpr 收到 1、粒子减半、同屏 120、关阴影与晕影
    let slowN = 0;
    const frame = (ts: number) => {
      if (!last) last = ts;
      let dt = (ts - last) / 1000;
      last = ts;
      if (!isFinite(dt) || dt < 0) dt = 0;
      if (dt > 0.05) dt = 0.05;

      if (!world.over && !world.cards) {
        if (world.fx.hitstop > 0) {
          // 命中停顿：世界冻住，画面继续（这一帧的「重量」全靠它）
          world.fx.hitstop = Math.max(0, world.fx.hitstop - dt);
        } else {
          acc += dt;
          if (acc > 0.12) acc = 0.12;
          while (acc >= STEP) {
            world.setInput(input.stick.dx, input.stick.dy, input.stick.mag);
            world.update(STEP);
            acc -= STEP;
            if (world.over || world.cards) break;
          }
          perf.endFrame(dt);
        }
      } else {
        perf.endFrame(dt);
      }

      renderer.draw(world, input.stick, debug);

      if (!perf.low && ts > 1500) {
        if (dt > 0.0215) slowN++; else if (slowN > 0) slowN--;
        if (slowN >= 30) {
          perf.low = true;
          slowN = 0;
          renderer.resize();
        }
      }
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);

    const probe: Probe = {
      world: world, stick: input.stick, renderer: renderer,
      restart: restart,
      step: (sec: number, strategy?: string) => {
        const steps = Math.round(sec * 30);
        for (let i = 0; i < steps; i++) {
          if (world.over) break;
          if (strategy) pilot.strategy = strategy as any;
          pilot.step(world, 1 / 30);
          world.update(1 / 30);
        }
        return { t: world.t, kills: world.kills, level: world.levelup.level, over: world.over, won: world.won };
      },
      result: () => world.result(),
      debug: () => world.debugResult(),
      events: () => world.bridge.queue,
      runId: () => world.bridge.runId,
      setEventSink: (fn: (e: any) => void) => { world.bridge.sink = fn; }
    };
    (window as any).__L1 = probe;

    // 首屏：让画布拿到第一阶段，避免前 0.5 秒是黑屏
    renderer.draw(world, input.stick, debug);
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => L1.boot());
  } else {
    L1.boot();
  }
}
