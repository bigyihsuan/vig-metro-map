import type { Bullet } from "./bullet";
import type { Point } from "./point";

type StationLabel = { name: string; point: Point };

type Station = {
    label: StationLabel;
    bullets: Bullet[];
};

export function createStation(label: StationLabel, bullets: Bullet[]): Station {
    if (bullets.length < 1) {
        throw new Error(`Station bullet list must have at least 1 bullet, got none`);
    }
    return {
        label,
        bullets,
    };
}

export type { Station };
