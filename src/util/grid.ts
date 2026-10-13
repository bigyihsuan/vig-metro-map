export interface GridCoordinate {
    x: number;
    y: number;
}

export function compareCoordinates(a: GridCoordinate, b: GridCoordinate): number {
    return a.x - b.x || a.y - b.y;
}
