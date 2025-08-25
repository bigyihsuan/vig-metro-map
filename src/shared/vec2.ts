import { Vectorish } from "../interface/vec.js";

/** Vec2 represents a column vector of 2 numbers.
 * @property x: the first element
 * @property y: the second element
 */
export class Vec2 extends Array implements Vectorish<Vec2> {
    static new(x: number, y: number): Vec2 {
        return new Vec2([x, y]);
    }

    static fromPair(pair: [number, number]): Vec2 {
        return new Vec2(pair);
    }

    constructor(pair: [number, number]) {
        super(2);
        pair.forEach((e, i) => {
            this[i] = e;
        });
    }

    get x(): number { return this[0]; }
    get y(): number { return this[1]; }

    /**
     * adds another vector to this and returns the sum.
     * @param b the other vector
     * @returns a new vector
     */
    add(b: Vec2): Vec2 {
        return Vec2.new(this.x + b[0], this.y + b[1]);
    }

    sub(b: Vec2): Vec2 {
        return Vec2.new(this.x - b[0], this.y - b[1]);
    }

    scale(s: number): Vec2 {
        return Vec2.new(this.x * s, this.y * s);
    }

    mult(m: Mat2x2): Vec2 {
        return Vec2.new(
            this.x * m[0][0] + this.y * m[0][1],
            this.x * m[1][0] + this.y * m[1][1],
        );
    }

    asPair(): { x: number; y: number } {
        return { x: this.x, y: this.y };
    }

    asTup(): [number, number] {
        return [this.x, this.y];
    }

    toJSON() {
        return this.asPair();
    }
}

export class Mat2x2 extends Array {
    static new(x: [number, number], y: [number, number]): Mat2x2 {
        return new Mat2x2([x, y]);
    }

    static from4Scalars(a: number, b: number, c: number, d: number): Mat2x2 {
        return new Mat2x2([[a, b], [c, d]]);
    }

    static from2D(arr: [[number, number], [number, number]]): Mat2x2 {
        return new Mat2x2(arr);
    }

    static rotation(angleRad: number): Mat2x2 {
        return new Mat2x2([
            [Math.cos(angleRad), -Math.sin(angleRad)],
            [Math.sin(angleRad), Math.cos(angleRad)],
        ]);
    }

    constructor(arr: [[number, number], [number, number]]) {
        super(2);
        arr.forEach((e, i) => {
            this[i] = e;
        });
    }
}
