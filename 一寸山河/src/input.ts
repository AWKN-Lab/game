// 输入：把指针事件拆成摇杆的 down/move/up，另外把「点到了 UI」的事件让回给 main。
namespace L1 {
  export class InputHost {
    stick = new Joystick();
    private downId: number | null = null;
    /** 返回 true 表示这一下被 UI 吃掉了（卡片 / 重开），摇杆不要接管 */
    onUiDown: (p: Vec2) => boolean;
    onUiMove: (p: Vec2) => void;

    constructor(cv: HTMLCanvasElement, private renderer: Renderer,
      onUiDown: (p: Vec2) => boolean) {
      this.onUiDown = onUiDown;
      this.onUiMove = () => { };
      const opts: any = { passive: false };
      cv.addEventListener("pointerdown", (e: PointerEvent) => this.down(e), opts);
      cv.addEventListener("pointermove", (e: PointerEvent) => this.move(e), opts);
      cv.addEventListener("pointerup", (e: PointerEvent) => this.up(e), opts);
      cv.addEventListener("pointercancel", (e: PointerEvent) => this.up(e), opts);
      cv.addEventListener("contextmenu", (e: Event) => e.preventDefault());
    }

    private down(e: PointerEvent): void {
      e.preventDefault();
      const p = this.renderer.toLocal(e.clientX, e.clientY);
      if (this.onUiDown(p)) return;
      this.downId = e.pointerId;
      this.stick.down(p.x, p.y, e.pointerId);
    }

    private move(e: PointerEvent): void {
      if (e.pointerId !== this.downId) return;
      e.preventDefault();
      const p = this.renderer.toLocal(e.clientX, e.clientY);
      this.stick.move(p.x, p.y);
    }

    private up(e: PointerEvent): void {
      if (e.pointerId !== this.downId) return;
      this.downId = null;
      this.stick.up();
    }
  }
}
