import { describe, expect, it } from "vitest";
import { CELL_PX } from "../constants/units";
import { STRAIGHT, traceLine } from "../model/linePath";
import { linePathData, lineOutlineData } from "./linePathData";

const C = CELL_PX;
const straight = traceLine({ from: { x: 0, y: 0 }, to: { x: 2, y: 0 } }, STRAIGHT);
/** Right one cell, then around (1, 1) at radius 1. */
const turn = traceLine({ from: { x: 0, y: 0 }, to: { x: 2, y: 1 } }, { kind: "turn", first: "horizontal" });

describe("linePathData", () => {
    it("draws a straight line, and a turn with its arc", () => {
        expect(linePathData(straight)).toBe(`M 0 0 L ${2 * C} 0`);
        expect(linePathData(turn)).toBe(`M 0 0 L ${C} 0 A ${C} ${C} 0 0 1 ${2 * C} ${C} L ${2 * C} ${C}`);
    });
});

describe("lineOutlineData", () => {
    const H = C / 2;

    it("goes around a straight line", () => {
        expect(lineOutlineData(straight, H)).toBe(
            `M 0 ${-H} L ${2 * C} ${-H} A ${H} ${H} 0 0 1 ${2 * C} ${H} L 0 ${H} A ${H} ${H} 0 0 1 0 ${-H} Z`,
        );
    });

    it("goes around a turn, along arcs with the same center on both sides", () => {
        expect(lineOutlineData(turn, H)).toBe(
            [
                `M 0 ${-H} L ${C} ${-H} A ${C + H} ${C + H} 0 0 1 ${2 * C + H} ${C} L ${2 * C + H} ${C}`,
                `A ${H} ${H} 0 0 1 ${2 * C - H} ${C}`,
                `L ${2 * C - H} ${C} A ${H} ${H} 0 0 0 ${C} ${H} L 0 ${H} A ${H} ${H} 0 0 1 0 ${-H} Z`,
            ].join(" "),
        );
    });
});
