import { Color } from "../constants/colors";
import { createBulletAppearance as bullet } from "../model/bullet";
import { type MapDocument, createMapDocument } from "../model/document";
import { createLine } from "../model/line";
import type { Axis } from "../model/point";
import { createService } from "../model/service";
import { createStation, createStationLabel, type LabelAlign, type Station } from "../model/station";

/** From the outermost ring to the innermost. */
const SERVICES = [
    createService("1", Color.BLUE, "1"),
    createService("2", Color.ORANGE, "2"),
    createService("3", Color.LIME, "3"),
    createService("4", Color.RED, "4"),
    createService("5", Color.GREEN, "5"),
    createService("6", Color.PURPLE, "6"),
];

/** A station with a bullet for each service, in a row from the origin out toward (dx, dy), its label past the end. */
function arm(name: string, dx: number, dy: number, align: LabelAlign): Station {
    /** The cell this many cells out. Adding 0 turns -0 into 0. */
    const out = (cells: number) => ({ x: dx * cells + 0, y: dy * cells + 0 });
    return createStation(
        createStationLabel(name, out(SERVICES.length + 1), align),
        SERVICES.map(({ symbol }, i) => bullet(out(SERVICES.length - i), symbol)),
    );
}

const NORTH = arm("North", 0, -1, { horizontal: "center", vertical: "middle" });
const EAST = arm("East", 1, 0, { horizontal: "left", vertical: "middle" });
const SOUTH = arm("South", 0, 1, { horizontal: "center", vertical: "middle" });
const WEST = arm("West", -1, 0, { horizontal: "right", vertical: "middle" });

/** Each service's line from one station to another, turning 90 degrees on the way. */
function turns(from: Station, to: Station, first: Axis) {
    return SERVICES.map(({ color }, i) => ({
        ...createLine(from.bullets[i], to.bullets[i], { kind: "turn", first }),
        color,
    }));
}

/** Placeholder content until documents can be loaded or edited: each service runs in a ring through all four stations. */
export const SAMPLE_DOCUMENT: MapDocument = createMapDocument(
    [NORTH, EAST, SOUTH, WEST],
    [
        ...turns(NORTH, EAST, "horizontal"),
        ...turns(EAST, SOUTH, "vertical"),
        ...turns(SOUTH, WEST, "horizontal"),
        ...turns(WEST, NORTH, "vertical"),
    ],
    SERVICES,
);
