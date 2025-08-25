import Clone from "../interface/clone.js";
import { Vectorish } from "../interface/vec.js";
import { CELL_WIDTH_PX } from "./constant.js";
import { Dir } from "./dir.js";
import { Vec2 } from "./vec2.js";

/**
 * @type Pos
 * is a position of (int,int).
 * It represents the grid of elements of the metro.
 * All coordinates are aligned to the integer grid.
 */
export class Pos extends Vec2 implements Vectorish<Pos>, Clone<Pos> {
    constructor(x: number, y: number) {
        super([x, y]);
    }

    public static origin(): Pos {
        return new Pos(0, 0);
    }

    /** Creates a new Pos from a pair of SVG-space coordinates.
     * @param x real x-coord
     * @param y real y-coord
     * @returns the Pos at that real coordinate
     */
    public static fromReal(x: number, y: number): Pos {
        return new Pos(
            x / CELL_WIDTH_PX,
            y / CELL_WIDTH_PX,
        );
    }

    public static from(v: Vec2): Pos {
        return new Pos(v[0], v[1]);
    }

    get x(): number { return this[0]; }
    get y(): number { return this[1]; }

    /** Converts this Pos to SVG-space coordinates
     * @returns a Vec2 containing SVG-space coordinates
     */
    toReal(): Vec2 {
        return Vec2.new(this.x * CELL_WIDTH_PX, this.y * CELL_WIDTH_PX);
    }

    add(v: Pos): Pos {
        return Pos.from(super.add(v));
    };

    sub(v: Pos): Pos {
        return Pos.from(super.sub(v));
    };

    scale(s: number): Pos {
        return Pos.from(super.scale(s));
    };

    addDelta(distance: number, dir: Dir): Pos {
        return this.add(Pos.from(dir.unitOffset).scale(distance));
    }

    offset(x: number, y: number): Pos {
        return new Pos(this.x + x, this.y + y);
    }

    clone(): Pos {
        return new Pos(this.x, this.y);
    }
}
