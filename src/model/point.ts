/**
 * A position on the infinite map grid, in whole grid cells (not pixels).
 *
 * Cell (0, 0) is the origin, centered in the view when the editor opens.
 * Elements sit on the center of their cell, so a point's center in world
 * pixels is `(x * CELL_PX, y * CELL_PX)`.
 *
 * Plain data, so it serializes directly into the map document.
 */
type Point = {
    /** Column, in cells. Increases to the right. Integer. */
    x: number;
    /** Row, in cells. Increases downward, as in SVG and canvas. Integer. */
    y: number;
};

/**
 * A position on the map that need not be the center of a cell, in cells (not
 * pixels) on the same axes as `Point`. Worked out from the document, or from
 * the pointer; never stored in the document.
 */
type Position = { x: number; y: number };

/** Along a row of the grid, or along a column. */
type Axis = "horizontal" | "vertical";

export type { Axis, Point, Position };

/** The axis at a right angle to this one. */
export function otherAxis(axis: Axis): Axis {
    return axis === "horizontal" ? "vertical" : "horizontal";
}

/** The cell a position falls in. */
export function cellAt(p: Position): Point {
    // Adding 0 turns -0 into 0.
    return { x: Math.round(p.x) + 0, y: Math.round(p.y) + 0 };
}

/** The straight-line distance between two positions, in cells. */
export function distance(a: Position, b: Position): number {
    return Math.hypot(a.x - b.x, a.y - b.y);
}
