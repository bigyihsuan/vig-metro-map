import type { JSX } from "react/jsx-runtime";
import type { TransferProps } from "../components/transfers/TransferProps";
import type { BulletProps } from "../components/bullets/Bullet";

export interface GridCoordinate {
    x: number;
    y: number;
}

export function compareCoordinates(a: GridCoordinate, b: GridCoordinate): number {
    return a.x - b.x || a.y - b.y;
}

export function bulletCoordinates(trunkTransfer: JSX.Element): GridCoordinate[] {
    const bullets = (trunkTransfer.props as TransferProps).children;
    const coordinates = bullets.map((b) => (b.props as BulletProps).coordinate);

    return coordinates.toSorted(compareCoordinates);
}
