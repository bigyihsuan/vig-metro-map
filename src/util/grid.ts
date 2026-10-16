import type { JSX } from "react/jsx-runtime";
import type { BulletProps } from "../components/bullets/Bullet";
import type { TransferProps } from "../components/transfers/TransferProps";
import TrunkTransfer from "../components/transfers/TrunkTransfer";

export interface GridCoordinate {
    x: number;
    y: number;
}

export function compareCoordinates(a: GridCoordinate, b: GridCoordinate): number {
    return a.x - b.x || a.y - b.y;
}

export function bulletCoordinates(child: JSX.Element): GridCoordinate[] {
    const coordinates =
        child.type === TrunkTransfer
            ? (child.props as TransferProps).children.flatMap(bulletCoordinates)
            : [(child.props as BulletProps).coordinate];

    return coordinates.toSorted(compareCoordinates);
}
