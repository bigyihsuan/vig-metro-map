import { describe, expect, it } from "vitest";
import { createBulletAppearance } from "./bullet";
import { createMapDocument } from "./document";
import { sameSelection, selectionInDocument, selectionStations, stationsSelection, toggleStation } from "./selection";
import { createStation } from "./station";

const fulton = createStation({ name: "Fulton St", point: { x: 0, y: 1 } }, [
    createBulletAppearance({ x: 0, y: 0 }, "A"),
    createBulletAppearance({ x: 1, y: 0 }, "C"),
]);
const hoyt = createStation({ name: "Hoyt", point: { x: 0, y: 4 } }, [createBulletAppearance({ x: 0, y: 3 }, "G")]);
const doc = createMapDocument([fulton, hoyt]);
const [a] = fulton.bullets;

describe("stationsSelection", () => {
    it("selects nothing, one station, or a group", () => {
        expect(stationsSelection([])).toBeNull();
        expect(stationsSelection([hoyt.id])).toEqual({ kind: "stationLabel", station: hoyt.id });
        expect(stationsSelection([hoyt.id, fulton.id])).toEqual({ kind: "stations", stations: [hoyt.id, fulton.id] });
    });
});

describe("selectionStations", () => {
    it("gives the stations a selection touches", () => {
        expect(selectionStations(doc, null)).toEqual([]);
        expect(selectionStations(doc, { kind: "bullet", id: a.id })).toEqual([fulton.id]);
        expect(selectionStations(doc, { kind: "stationLabel", station: hoyt.id })).toEqual([hoyt.id]);
    });
});

describe("toggleStation", () => {
    it("adds a station to the selected element's station as a group", () => {
        expect(toggleStation(doc, { kind: "bullet", id: a.id }, hoyt.id)).toEqual({
            kind: "stations",
            stations: [fulton.id, hoyt.id],
        });
    });

    it("selects a station from nothing", () => {
        expect(toggleStation(doc, null, hoyt.id)).toEqual({ kind: "stationLabel", station: hoyt.id });
    });

    it("takes a station out of a group, down to one and then none", () => {
        const group = { kind: "stations", stations: [fulton.id, hoyt.id] } as const;
        const one = toggleStation(doc, group, fulton.id);
        expect(one).toEqual({ kind: "stationLabel", station: hoyt.id });
        expect(toggleStation(doc, one, hoyt.id)).toBeNull();
    });
});

describe("selectionInDocument", () => {
    it("drops what has left the document", () => {
        expect(selectionInDocument(doc, { kind: "bullet", id: "missing" })).toBeNull();
        expect(selectionInDocument(doc, { kind: "stations", stations: [fulton.id, "missing"] })).toEqual({
            kind: "stationLabel",
            station: fulton.id,
        });
        const group = { kind: "stations", stations: [fulton.id, hoyt.id] } as const;
        expect(selectionInDocument(doc, group)).toBe(group);
    });
});

describe("sameSelection", () => {
    it("compares by content", () => {
        expect(
            sameSelection({ kind: "stations", stations: ["x", "y"] }, { kind: "stations", stations: ["x", "y"] }),
        ).toBe(true);
        expect(sameSelection({ kind: "stationLabel", station: "x" }, null)).toBe(false);
    });
});
