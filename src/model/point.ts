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

export type { Point };
