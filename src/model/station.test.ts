import { describe, expect, it } from "vitest";
import { createBullet, createBulletAppearance } from "./bullet";
import { createMapDocument, isOccupied } from "./document";
import {
    bulletPositions,
    canAddStationBullet,
    createStation,
    isValidStation,
    isValidStationLayout,
    nearestSlot,
    slotPosition,
    isValidStationName,
    stationTransferBars,
} from "./station";

describe("createStation", () => {
    const bullet = createBulletAppearance({ x: 0, y: 0 }, "A");

    it("builds a station from a label and bullets", () => {
        const label = { name: "Fulton St", point: { x: 1, y: 0 } };
        const station = createStation(label, [bullet]);
        expect(station).toEqual({
            id: station.id,
            label,
            anchor: { x: 0, y: 0 },
            bullets: [{ ...bullet, id: station.bullets[0].id, station: station.id }],
        });
    });

    it("links its bullets back to it", () => {
        const station = createStation({ name: "Fulton St", point: { x: 1, y: 0 } }, [bullet], "fulton");
        expect(station.bullets.map((b) => b.station)).toEqual(["fulton"]);
    });

    it("gives bullets new IDs, keeping any they have", () => {
        const kept = createBullet("elsewhere", { x: 1, y: 0 }, "C", { id: "kept" });
        const station = createStation({ name: "Fulton St", point: { x: 1, y: 0 } }, [bullet, kept]);
        expect(station.bullets[0].id).not.toBe("");
        expect(station.bullets[1]).toEqual({ ...kept, station: station.id });
    });

    it("gives each station a distinct ID, unless one is given", () => {
        const label = { name: "Fulton St", point: { x: 1, y: 0 } };
        expect(createStation(label, [bullet]).id).not.toBe(createStation(label, [bullet]).id);
        expect(createStation(label, [bullet], "fixed").id).toBe("fixed");
    });

    it("rejects a station with no bullets", () => {
        expect(() => createStation({ name: "Fulton St", point: { x: 0, y: 0 } }, [])).toThrow();
    });

    it("rejects a blank name", () => {
        expect(() => createStation({ name: " \n ", point: { x: 0, y: 0 } }, [bullet])).toThrow();
    });
});

describe("isValidStationName", () => {
    it("accepts names with line breaks", () => {
        expect(isValidStationName("161 St\nYankee Stadium")).toBe(true);
    });

    it("rejects empty and whitespace-only names", () => {
        expect(isValidStationName("")).toBe(false);
        expect(isValidStationName("  \n")).toBe(false);
    });
});

describe("isOccupied", () => {
    const doc = createMapDocument([
        createStation({ name: "Fulton St", point: { x: 5, y: 5 } }, [createBulletAppearance({ x: 2, y: 3 }, "2")]),
    ]);

    it("sees station bullets", () => {
        expect(isOccupied(doc, { x: 2, y: 3 })).toBe(true);
        expect(isOccupied(doc, { x: 0, y: 0 })).toBe(false);
    });

    it("does not count a station label as occupying its cell", () => {
        expect(isOccupied(doc, { x: 5, y: 5 })).toBe(false);
    });
});

describe("stationTransferBars", () => {
    const station = (...points: [number, number][]) =>
        createStation(
            { name: "Station", point: { x: 0, y: -2 } },
            points.map(([x, y]) => createBulletAppearance({ x, y }, "")),
        );
    /** Bars as sorted endpoint pairs, so the anchor chosen does not matter. */
    const segments = (bars: ReturnType<typeof stationTransferBars>) =>
        bars
            .map(({ from, to }) =>
                [
                    [from.x, from.y],
                    [to.x, to.y],
                ].sort((a, b) => a[1] - b[1] || a[0] - b[0]),
            )
            .sort();

    it("gives a single bullet no bars", () => {
        expect(stationTransferBars(station([0, 0]))).toEqual([]);
    });

    it("joins a horizontal line end to end, whatever the bullet order", () => {
        expect(segments(stationTransferBars(station([1, 0], [0, 0], [2, 0])))).toEqual([
            [
                [0, 0],
                [2, 0],
            ],
        ]);
    });

    it("joins a diagonal line end to end, where its bullets are drawn", () => {
        const [bar, ...rest] = stationTransferBars(station([4, 0], [5, 1], [6, 2]));
        expect(rest).toEqual([]);
        expect(bar.from).toEqual({ x: 4, y: 0 });
        expect(bar.to.x).toBeCloseTo(4 + Math.SQRT2);
        expect(bar.to.y).toBeCloseTo(Math.SQRT2);
    });

    it("joins an L along both arms from its corner", () => {
        expect(segments(stationTransferBars(station([0, 4], [1, 3], [0, 3])))).toEqual([
            [
                [0, 3],
                [0, 4],
            ],
            [
                [0, 3],
                [1, 3],
            ],
        ]);
    });

    it("falls back to top-left-most to bottom-right-most for other shapes", () => {
        expect(stationTransferBars(station([0, 0], [1, 0], [3, 1]))).toEqual([
            { from: { x: 0, y: 0 }, to: { x: 3, y: 1 }, thin: false },
        ]);
    });

    it("makes bars between neighboring bullets thick", () => {
        expect(stationTransferBars(station([0, 0], [1, 0], [2, 0])).map((b) => b.thin)).toEqual([false]);
    });

    it("draws a thin bar across a gap between two bullets", () => {
        expect(stationTransferBars(station([0, 0], [3, 0]))).toEqual([
            { from: { x: 0, y: 0 }, to: { x: 3, y: 0 }, thin: true },
        ]);
    });

    it("splits a line at its gaps, keeping runs of neighbors thick", () => {
        const bars = stationTransferBars(station([0, 0], [1, 0], [4, 0], [5, 0], [6, 0]));
        expect(bars).toHaveLength(3);
        expect(segments(bars.filter((b) => b.thin))).toEqual([
            [
                [1, 0],
                [4, 0],
            ],
        ]);
        expect(segments(bars.filter((b) => !b.thin))).toEqual([
            [
                [0, 0],
                [1, 0],
            ],
            [
                [4, 0],
                [6, 0],
            ],
        ]);
    });

    it("splits each arm of an L at its own gaps", () => {
        const bars = stationTransferBars(station([0, 0], [0, 1], [2, 0]));
        expect(segments(bars.filter((b) => b.thin))).toEqual([
            [
                [0, 0],
                [2, 0],
            ],
        ]);
        expect(segments(bars.filter((b) => !b.thin))).toEqual([
            [
                [0, 0],
                [0, 1],
            ],
        ]);
    });

    it("splits a diagonal line at its gaps", () => {
        const bars = stationTransferBars(station([0, 0], [1, 1], [3, 3]));
        expect(bars.map((b) => b.thin)).toEqual([false, true]);
        expect(bars[1].from.x).toBeCloseTo(Math.SQRT1_2);
        expect(bars[1].to.x).toBeCloseTo(3 * Math.SQRT1_2);
    });
});

describe("isValidStationLayout", () => {
    const layout = (...points: [number, number][]) => isValidStationLayout(points.map(([x, y]) => ({ x, y })));

    it("accepts a single bullet", () => {
        expect(layout([0, 0])).toBe(true);
    });

    it("accepts horizontal, vertical and diagonal lines", () => {
        expect(layout([0, 0], [1, 0], [2, 0])).toBe(true);
        expect(layout([0, 0], [0, 1], [0, 2])).toBe(true);
        expect(layout([4, 0], [5, 1], [6, 2])).toBe(true);
        expect(layout([0, 0], [3, 0])).toBe(true);
    });

    it("accepts an L, upright or diagonal", () => {
        expect(layout([0, 3], [0, 4], [1, 3])).toBe(true);
        expect(layout([4, 5], [5, 6], [3, 6])).toBe(true);
    });

    it("rejects cells off any line from the others", () => {
        expect(layout([0, 0], [2, 1])).toBe(false);
        expect(layout([0, 0], [1, 0], [3, 1])).toBe(false);
    });

    it("rejects arms at 45 degrees, a T and a cross", () => {
        expect(layout([0, 0], [1, 0], [2, 1])).toBe(false);
        expect(layout([0, 0], [1, 0], [2, 0], [1, 1])).toBe(false);
        expect(layout([1, 0], [0, 1], [1, 1], [2, 1], [1, 2])).toBe(false);
    });
});

describe("canAddStationBullet", () => {
    const can = (points: [number, number][], [x, y]: [number, number]) =>
        canAddStationBullet(
            { anchor: { x: 0, y: 0 }, bullets: points.map(([px, py]) => ({ point: { x: px, y: py } })) },
            { x, y },
        );

    it("accepts a neighbor that extends a line or makes an L", () => {
        expect(can([[0, 0]], [1, 1])).toBe(true);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [2, 0],
            ),
        ).toBe(true);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [-1, 0],
            ),
        ).toBe(true);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [0, 1],
            ),
        ).toBe(true);
    });

    it("accepts a cell not next to any bullet that extends a line or makes an L", () => {
        expect(can([[0, 0]], [2, 0])).toBe(true);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [3, 0],
            ),
        ).toBe(true);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [0, 2],
            ),
        ).toBe(true);
        expect(can([[0, 0]], [3, 3])).toBe(true);
    });

    it("rejects a distant cell that breaks the line or L", () => {
        expect(can([[0, 0]], [2, 1])).toBe(false);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [3, 1],
            ),
        ).toBe(false);
    });

    it("rejects a neighbor that breaks the line or L", () => {
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                    [2, 0],
                ],
                [1, 1],
            ),
        ).toBe(false);
        expect(
            can(
                [
                    [0, 0],
                    [1, 0],
                ],
                [2, 1],
            ),
        ).toBe(false);
    });
});

describe("isValidStation", () => {
    const valid = ([ax, ay]: [number, number], ...points: [number, number][]) =>
        isValidStation(
            { x: ax, y: ay },
            points.map(([x, y]) => ({ x, y })),
        );

    it("accepts an anchor on a bullet, in a gap or past an end", () => {
        expect(valid([0, 0], [0, 0])).toBe(true);
        expect(valid([1, 0], [0, 0], [2, 0])).toBe(true);
        expect(valid([-2, 0], [0, 0], [1, 0])).toBe(true);
        expect(valid([0, 0], [2, -2])).toBe(true);
    });

    it("rejects an anchor off the station's line or L", () => {
        expect(valid([0, 0], [2, 1])).toBe(false);
        expect(valid([0, 1], [0, 0], [1, 0])).toBe(false);
        // The corner of an L that the two bullets alone would not make.
        expect(valid([0, 0], [1, 0], [0, 1])).toBe(false);
    });
});

describe("slotPosition", () => {
    const layout = (anchor: { x: number; y: number }, ...points: [number, number][]) => ({
        anchor,
        bullets: points.map(([x, y]) => ({ point: { x, y } })),
    });
    const gaps = (station: ReturnType<typeof layout>) => {
        const p = bulletPositions(station);
        return p.slice(1).map((q, i) => Math.hypot(q.x - p[i].x, q.y - p[i].y));
    };

    it("is the slot's own cell in horizontal and vertical stations", () => {
        expect(bulletPositions(layout({ x: 1, y: 5 }, [0, 5], [1, 5], [3, 5]))).toEqual([
            { x: 0, y: 5 },
            { x: 1, y: 5 },
            { x: 3, y: 5 },
        ]);
    });

    it("puts neighbors on a diagonal one cell apart, with the anchor on its cell", () => {
        const station = layout({ x: 1, y: 1 }, [0, 0], [1, 1], [2, 2]);
        for (const gap of gaps(station)) expect(gap).toBeCloseTo(1);
        expect(bulletPositions(station)[1]).toEqual({ x: 1, y: 1 });
    });

    it("keeps both arms of a diagonal L the same length, even anchored at an arm's end", () => {
        for (const gap of gaps(layout({ x: 0, y: 0 }, [0, 0], [1, 1], [2, 0]))) expect(gap).toBeCloseTo(1);
    });

    it("lines a local stop up with express stops anchored to the same track", () => {
        const express = slotPosition(layout({ x: 0, y: 0 }, [0, 0], [1, -1], [2, -2]), { x: 2, y: -2 });
        const local = slotPosition(layout({ x: 3, y: 3 }, [5, 1]), { x: 5, y: 1 });
        expect(local.x - express.x).toBeCloseTo(3);
        expect(local.y - express.y).toBeCloseTo(3);
    });
});

describe("nearestSlot", () => {
    const origin = { slot: { x: 0, y: 0 }, position: { x: 0, y: 0 } };
    /** Slots of a station with one bullet, on its anchor at the origin. */
    const near = (x: number, y: number) =>
        nearestSlot(origin, { x, y }, (slot) => {
            const station = { anchor: origin.slot, bullets: [{ point: origin.slot }] };
            if ((slot.x === 0 && slot.y === 0) || !canAddStationBullet(station, slot)) return null;
            return slotPosition({ ...station, bullets: [...station.bullets, { point: slot }] }, slot);
        });

    it("finds slots along rows and along compact diagonals", () => {
        expect(near(2.1, 0.2)).toEqual({ x: 2, y: 0 });
        expect(near(0.7, 0.7)).toEqual({ x: 1, y: 1 });
        // The fourth slot of a diagonal is just short of the third cell.
        expect(near(2.83, -2.83)).toEqual({ x: 4, y: -4 });
    });

    it("finds nothing away from any slot", () => {
        expect(near(5, 2)).toBeNull();
    });
});
