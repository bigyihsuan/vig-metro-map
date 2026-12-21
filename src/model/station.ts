import type { Bullet } from "./bullet";
import type { Point } from "./point";

/**
 * A station's name and where it is drawn. The name may contain line breaks;
 * the point is the horizontal and vertical center of the text.
 */
type StationLabel = { name: string; point: Point };

type Station = {
    label: StationLabel;
    bullets: Bullet[];
};

export function createStation(label: StationLabel, bullets: Bullet[]): Station {
    if (!isValidStationName(label.name)) {
        throw new Error(`Station name must not be blank, got "${label.name}"`);
    }
    if (bullets.length < 1) {
        throw new Error(`Station bullet list must have at least 1 bullet, got none`);
    }
    return {
        label,
        bullets,
    };
}

/** A station name must have some visible text. */
export function isValidStationName(name: string): boolean {
    return name.trim() !== "";
}

export type { Station, StationLabel };
