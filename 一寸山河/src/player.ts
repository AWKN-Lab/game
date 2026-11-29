// B-02 主角：移动、边界、抄录减速、受击无敌帧、脱离接触缓回。
namespace L1 {
  export const BOUNDS = { x0: 28, x1: 722, y0: 214, y1: 1298 };

  export class Player {
    x = W / 2; y = H * 0.62;
    r = TUNE.player.r;
    hp = TUNE.player.hp;
    maxHp = TUNE.player.hp;
    /** 朝向：阙口按它开在身后 */
    dx = 0; dy = -1;
    hurtCd = 0;
    sinceHit = 0;
    copying = false;
    extraLives = 0;
    dead = false;
    /** 调试免死（?god=1），只在自测用 */
    god = false;
    flash = 0;
    /** 本局累计承受伤害，结算「守」用 */
    taken = 0;

    reset(): void {
      this.x = W / 2; this.y = H * 0.62;
      this.hp = this.maxHp = TUNE.player.hp;
      this.dx = 0; this.dy = -1;
      this.hurtCd = 0; this.sinceHit = 0;
      this.copying = false; this.extraLives = 0;
      this.dead = false; this.flash = 0; this.taken = 0;
    }

    update(dt: number, dirX: number, dirY: number, mag: number, copying: boolean): void {
      this.copying = copying;
      if (mag > 0) {
        const n = norm(dirX, dirY);
        if (n.x !== 0 || n.y !== 0) { this.dx = n.x; this.dy = n.y; }
        const sp = TUNE.player.speed * mag * (copying ? TUNE.player.copySlow : 1);
        this.x += this.dx * sp * dt;
        this.y += this.dy * sp * dt;
      } else if (copying) {
        // 抄录时不走，但仍算「朝向下沉」的锚点
      }
      // 边界：竖屏上沿留给读数，两侧留刘海安全区
      this.x = clamp(this.x, BOUNDS.x0, BOUNDS.x1);
      this.y = clamp(this.y, BOUNDS.y0, BOUNDS.y1);

      if (this.hurtCd > 0) this.hurtCd -= dt;
      if (this.flash > 0) this.flash -= dt;
      this.sinceHit += dt;
      if (this.sinceHit > TUNE.player.regenDelay && this.hp < this.maxHp) {
        this.hp = Math.min(this.maxHp, this.hp + TUNE.player.regenPerSec * dt);
      }
    }

    /** 返回 true 表示这一下真的吃到了（已过无敌帧） */
    hurt(n: number): boolean {
      if (this.hurtCd > 0 || this.dead || this.god) return false;
      this.hp -= n;
      this.taken += n;
      this.hurtCd = TUNE.player.iframe;
      this.sinceHit = 0;
      this.flash = 0.16;
      if (this.hp <= 0) {
        if (this.extraLives > 0) {
          this.extraLives -= 1;
          this.hp = this.maxHp * 0.5;
          this.hurtCd = 1.6;
        } else {
          this.hp = 0;
          this.dead = true;
        }
      }
      return true;
    }

    heal(frac: number): void {
      this.hp = Math.min(this.maxHp, this.hp + this.maxHp * frac);
    }
  }
}
