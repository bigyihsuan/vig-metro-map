import { describe, expect, it } from "vitest";
import { CELL_PX } from "../constants/units";
import type { LineEnds } from "../model/linePath";
import { spineOutlineData } from "./spineOutlineData";

const seg = (x1: number, y1: number, x2: number, y2: number): LineEnds => ({
    from: { x: x1, y: y1 },
    to: { x: x2, y: y2 },
});
/** The outline at a quarter cell, in cells, with its flags kept as they are. */
const outline = (segments: LineEnds[], cornerCenter?: number) =>
    spineOutlineData(segments, CELL_PX / 4, cornerCenter)
        .split(/(?=[MLAZ])/)
        .map((command) => {
            const [letter, ...values] = command.trim().split(" ");
            // Adding 0 turns -0 into 0.
            const cells = values.map((v, i) =>
                letter === "A" && i >= 2 && i <= 4 ? v : Math.round((Number(v) / CELL_PX) * 1000) / 1000 + 0,
            );
            return [letter, ...cells].join(" ");
        });

describe("spineOutlineData", () => {
    const straight = ["M 2 -0.25", "A 0.25 0.25 0 0 1 2 0.25", "L 0 0.25", "A 0.25 0.25 0 0 1 0 -0.25", "Z"];

    it("goes around a straight segment with round ends", () => {
        expect(outline([seg(0, 0, 2, 0)])).toEqual(straight);
    });

    it("does not stop where segments go straight on, or draw a repeated one twice", () => {
        expect(outline([seg(0, 0, 1, 0), seg(2, 0, 1, 0), seg(1, 0, 0, 0)])).toEqual(straight);
    });

    it("goes around a branch in one path, with sharp inner corners", () => {
        expect(outline([seg(0, 0, 2, 0), seg(2, 0, 4, 0), seg(2, 0, 2, 2)])).toEqual([
            "M 4 -0.25",
            "A 0.25 0.25 0 0 1 4 0.25",
            "L 2.25 0.25",
            "L 2.25 2",
            "A 0.25 0.25 0 0 1 1.75 2",
            "L 1.75 0.25",
            "L 0 0.25",
            "A 0.25 0.25 0 0 1 0 -0.25",
            "Z",
        ]);
    });

    it("rounds inner corners around a center, and outer ones around the corner", () => {
        expect(outline([seg(0, 0, 2, 0), seg(2, 0, 2, 2)], 0.75)).toEqual([
            "M 2 -0.25",
            "A 0.25 0.25 0 0 1 2.25 0",
            "L 2.25 2",
            "A 0.25 0.25 0 0 1 1.75 2",
            "L 1.75 0.75",
            "A 0.5 0.5 0 0 0 1.25 0.25",
            "L 0 0.25",
            "A 0.25 0.25 0 0 1 0 -0.25",
            "Z",
        ]);
    });

    it("goes by way of the corner where a segment is too short for the sides to cross", () => {
        expect(outline([seg(0, 0, 2, 0), seg(2, 0, 2, 0.1)])).toContain("L 2 0");
    });

    it("has a path inside a loop of segments as well as around it", () => {
        const square = outline([seg(0, 0, 2, 0), seg(2, 0, 2, 2), seg(2, 2, 0, 2), seg(0, 2, 0, 0)]);
        expect(square.filter((c) => c === "Z")).toHaveLength(2);
        expect(square).toContain("L 1.75 1.75");
    });
});
