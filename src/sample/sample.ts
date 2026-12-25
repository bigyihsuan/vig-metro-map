import { Color } from "../constants/colors";
import { createBulletAppearance as bullet, type BulletAppearance } from "../model/bullet";
import { type MapDocument, createMapDocument } from "../model/document";
import type { Point } from "../model/point";
import { createService } from "../model/service";
import { createStation, createStationLabel } from "../model/station";

const SERVICES = [
    createService("A", Color.BLUE, "A"),
    createService("C", Color.BLUE, "C"),
    createService("E", Color.BLUE, "E"),
    createService("B", Color.ORANGE, "B"),
    createService("D", Color.ORANGE, "D"),
];

function bulletRow(symbols: string[], start: Point, dx: number, dy: number): BulletAppearance[] {
    return symbols.map((s, idx) => bullet({ x: start.x + dx * idx, y: start.y + dy * idx }, s));
}

/** Placeholder content until documents can be loaded or edited: each service runs in a ring through all four stations. */
export const SAMPLE_DOCUMENT: MapDocument = createMapDocument(
    [
        createStation(
            createStationLabel("59 St-Columbus Circle", { x: -3, y: -10 }, { horizontal: "right", vertical: "middle" }),
            bulletRow("ACBD".split(""), { x: -2, y: -10 }, 1, 0),
        ),
        createStation(
            createStationLabel("50 St", { x: -3, y: -4 }, { horizontal: "right", vertical: "middle" }),
            bulletRow("CE".split(""), { x: -1, y: -4 }, 1, 0),
        ),
        createStation(
            createStationLabel("42 St", { x: -3, y: 0 }, { horizontal: "right", vertical: "middle" }),
            bulletRow("ACE".split(""), { x: -2, y: 0 }, 1, 0),
        ),
        createStation(
            createStationLabel("7 Av", { x: 5, y: -8 }, { horizontal: "left", vertical: "middle" }),
            bulletRow("DBE".split(""), { x: 5, y: -7 }, 0, 1),
        ),
    ],
    [],
    SERVICES,
);
