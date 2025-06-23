import { Line } from "../metro/line";
import { Station } from "../metro/station";
import { Dir, Dirs, Turn } from "./dir";
import { Pos } from "./pos";
import { PathDirective } from "./svg";

export class Connection {
    private constructor(
        public start: Station,
        public end: Station,
        public line: Line,
        public segments: Segment[] = [],
    ) {}

    // static createSegments(start: Station, end: Station, initialDir?: Dir): Segment[] {
    //     // find the initial direction
    //     const initialDir = Dirs.closestDirBetween(start, end);

    //     // connections are always a straight, then a curve, then a straight
    //     // straights may be length 0, to represent starting/ending on a curve
    //     // the curve radius is at minimum 1; meaning if it's 0 it is skipped over

    //     return [];
    // }
}

type SegmentOpts = {
    startPos: Pos;
    startDir: Dir;
};

type StraightOpts = { length: number } & SegmentOpts;
type CurveOpts = {
    turn: "clockwise" | "counterclockwise";
    radius: number;
} & SegmentOpts;

abstract class Segment {
    startPos: Pos;
    startDir: Dir;
    b: PathDirective;
    constructor(opts: SegmentOpts) {
        this.startPos = opts.startPos;
        this.startDir = opts.startDir;
        this.b = new PathDirective();
    }

    abstract directive(): PathDirective;
}

class Straight extends Segment {
    length: number;
    constructor(opts: StraightOpts) {
        super(opts);
        this.length = opts.length;
    }

    public static empty(startPos: Pos, startDir: Dir): Straight {
        return new Straight({
            length: 0,
            startPos, startDir,
        });
    }

    directive(): PathDirective {
        this.b.moveTo(...this.startPos.toReal().toPair());
        switch (this.startDir) {
            case Dirs.N:
            case Dirs.S: {
                return this.b.verticalRelative(this.length);
            }
            case Dirs.E:
            case Dirs.W: {
                return this.b.horizontalRelative(this.length);
            }
            case Dirs.NE:
            case Dirs.SE:
            case Dirs.SW:
            case Dirs.NW: {
                const dx = this.length * Math.cos(this.startDir.angleRad);
                const dy = this.length * Math.sin(this.startDir.angleRad);
                return this.b.lineToRelative(dx, dy);
            }
        }
        throw new Error("unhandled dir");
    }
}

abstract class Curve extends Segment {
    turn: Turn;
    radius: number = 1;

    constructor(opts: CurveOpts) {
        super(opts);
        this.turn = opts.turn;
        this.radius = opts.radius;
    };
}

class Curve45 extends Curve {
    directive(): PathDirective {
        const { x, y } = this.startPos.toReal();
        const endDir = this.startDir.rotate45(this.turn);

        const endPos = this.startPos.clone().addDelta(this.radius, this.startDir).addDelta(this.radius, endDir);
        const { x: endX, y: endY } = endPos.toReal();

        return this.b
            .moveTo(x, y)
            .quadraticRelative(x, y, endX, endY);
    }
}

class Curve90 extends Curve {
    turn: Turn = "clockwise";
    radius: number = 1;

    directive(): PathDirective {
        const { x, y } = this.startPos.toReal();

        const control = new Pos(1, 0).scale(this.radius);
        const end = new Pos(1, 1).scale(this.radius);

        return this.b
            .moveTo(x, y)
            .quadraticRelative(control.toReal().x, control.toReal().y, end.toReal().x, end.toReal().y);
    }
}
