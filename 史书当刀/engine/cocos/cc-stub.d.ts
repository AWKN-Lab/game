/**
 * 只为类型检查存在的 cc 桩：不是为了跑，是为了让 engine/cocos/SheetMount.ts
 * 进一遍 tsc，免得再写出「引擎里不存在的枚举」这类错。
 *
 * 形状照 3.8 文档的 API：Label 的 Vertical Align 只有 TOP / CENTER / BOTTOM，
 * 没有 BASELINE；要用别的对齐，桩里也得先有。
 * 数值不照抄（enum 具体值无关紧要），只保证成员名与参数类型对得上。
 */
declare module 'cc' {
  export class Color {
    constructor(r?: number, g?: number, b?: number, a?: number);
    fromHEX(hex: string): void;
    set(r: number, g: number, b: number, a?: number): Color;
  }

  export class Vec3 {
    constructor(x?: number, y?: number, z?: number);
    x: number;
    y: number;
    z: number;
  }

  export class Size {
    constructor(width?: number, height?: number);
    width: number;
    height: number;
  }

  export class Node {
    constructor(name?: string);
    name: string;
    position: Vec3;
    addComponent<T>(ctor: new (...args: never[]) => T): T;
    getComponent<T>(ctor: new (...args: never[]) => T): T | null;
    addChild(child: Node): void;
    setPosition(pos: Vec3): void;
    destroy(): boolean;
  }

  export class Component {
    node: Node;
    addComponent<T>(ctor: new (...args: never[]) => T): T;
    getComponent<T>(ctor: new (...args: never[]) => T): T | null;
  }

  export class UITransform extends Component {
    width: number;
    height: number;
    setContentSize(size: Size): void;
    setAnchorPoint(x: number, y: number): void;
  }

  export class Font {}

  /** 装饰器里显式标整数类型用；不标依赖 design:type，构建时常拿到 undefined */
  export class CCInteger {}

  export class Label extends Component {
    string: string;
    fontSize: number;
    lineHeight: number;
    color: Color;
    horizontalAlign: number;
    verticalAlign: number;
    overflow: number;
    enableWrapText: boolean;
    font: Font | null;
    useSystemFont: boolean;
    fontFamily: string;
    static HorizontalAlign: { LEFT: number; CENTER: number; RIGHT: number };
    /** 3.8 只有这三项：写 BASELINE 会在真引擎里对不上 */
    static VerticalAlign: { TOP: number; CENTER: number; BOTTOM: number };
    static Overflow: { NONE: number; CLAMP: number; SHRINK: number; RESIZE_HEIGHT: number };
  }

  export class Graphics extends Component {
    lineWidth: number;
    strokeColor: Color;
    fillColor: Color;
    rect(x: number, y: number, w: number, h: number): void;
    roundRect(x: number, y: number, w: number, h: number, r: number): void;
    stroke(): void;
    fill(): void;
  }

  export const _decorator: {
    ccclass(name: string): ClassDecorator;
    property(options?: unknown): PropertyDecorator;
  };
}
