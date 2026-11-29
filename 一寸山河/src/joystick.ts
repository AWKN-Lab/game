// B-01 跟手摇杆：任意位置按下即生成，抬手即消失，死区 12px，输出归一化方向。
// 纯逻辑，不碰 DOM：指针事件由 input.ts 拆成 down/move/up 再喂进来。
namespace L1 {
  export interface StickSnapshot {
    active: boolean;
    ox: number; oy: number;
    x: number; y: number;
    dx: number; dy: number;
    mag: number;
    dist: number;
  }

  export class Joystick {
    active = false;
    pointerId: number | null = null;
    ox = 0; oy = 0; x = 0; y = 0;
    /** 输出方向（还没到死区时保持上一次，不抖） */
    dx = 0; dy = -1;
    mag = 0;
    dist = 0;
    private lastDx = 0;
    private lastDy = -1;

    down(px: number, py: number, id: number): void {
      this.active = true;
      this.pointerId = id;
      this.ox = px; this.oy = py;
      this.x = px; this.y = py;
      this.mag = 0;
      this.dist = 0;
      // 按下即出摇杆，坐标就是按点（验收：40px 内出摇杆）
      this.dx = this.lastDx;
      this.dy = this.lastDy;
    }

    move(px: number, py: number): void {
      if (!this.active) return;
      this.x = px; this.y = py;
      const vx = px - this.ox, vy = py - this.oy;
      const l = len(vx, vy);
      this.dist = l;
      if (l > TUNE.stick.deadzone) {
        // 先归一化，再按行程给量；不混用像素与比例（坑 #1）
        const n = norm(vx, vy);
        this.dx = n.x; this.dy = n.y;
        this.lastDx = n.x; this.lastDy = n.y;
        const k = (l - TUNE.stick.deadzone) / (TUNE.stick.ringR - TUNE.stick.deadzone);
        this.mag = clamp(k, 0, 1);
      } else {
        this.mag = 0;   // 死区内不动，但方向保留
      }
    }

    up(): void {
      this.active = false;
      this.pointerId = null;
      this.mag = 0;
    }

    snapshot(): StickSnapshot {
      return {
        active: this.active, ox: this.ox, oy: this.oy, x: this.x, y: this.y,
        dx: this.dx, dy: this.dy, mag: this.mag, dist: this.dist
      };
    }

    /** 给无头模拟用：不来指针事件，直接给方向与力度 */
    setVirtual(dx: number, dy: number, mag: number): void {
      const n = norm(dx, dy);
      if (n.x === 0 && n.y === 0) { this.mag = 0; return; }
      this.dx = n.x; this.dy = n.y;
      this.lastDx = n.x; this.lastDy = n.y;
      this.active = mag > 0.01;
      this.mag = clamp(mag, 0, 1);
    }
  }
}
