import { CELL_SIZE_PX, LINE_WIDTH, PADDING_PX } from "../constants";
import { Color, NYCT } from "../colors";
import type { MapBullet, MapDocument, MapStation, MapTile } from "./mapDocument";
import { toRune } from "../util/rune";

const tileColors: Record<MapTile["kind"], string> = {
    "land-white": Color.WHITE,
    "land-tan": "#e9ddc7",
    water: "#b8d7e8",
    beach: "#efe2b3",
    park: "#c5d6b8",
    border: "#b8b8b8",
};

function escapeXml(value: string): string {
    return value.replace(/[<>&"']/g, (character) => {
        switch (character) {
            case "<": return "&lt;";
            case ">": return "&gt;";
            case "&": return "&amp;";
            case '"': return "&quot;";
            default: return "&apos;";
        }
    });
}

function stationBullets(station: MapStation): MapBullet[] {
    return station.bullets.toSorted((a, b) => a.coordinate.x - b.coordinate.x || a.coordinate.y - b.coordinate.y);
}

function bulletSvg(bullet: MapBullet): string {
    const x = bullet.coordinate.x * CELL_SIZE_PX;
    const y = bullet.coordinate.y * CELL_SIZE_PX;
    const radius = LINE_WIDTH / 2;
    const attributes = bullet.style === "limited"
        ? `fill="${Color.WHITE}" stroke="${Color.BLACK}" stroke-width="${PADDING_PX / 2}"`
        : bullet.style === "bus-replacement"
          ? `fill="${NYCT.LIGHT_GRAY}" stroke="${Color.BLACK}" stroke-width="${PADDING_PX / 2}"`
          : `fill="${Color.BLACK}"`;
    const sideLength = CELL_SIZE_PX / Math.SQRT2;
    const shape = bullet.style === "express"
        ? `<rect x="${x - sideLength / 2}" y="${y - sideLength / 2}" width="${sideLength}" height="${sideLength}" transform="rotate(45 ${x} ${y})" ${attributes}/>`
        : `<circle cx="${x}" cy="${y}" r="${radius}" ${attributes}/>`;
    const textColor = bullet.style === "limited" || bullet.style === "bus-replacement" ? Color.BLACK : Color.WHITE;
    return `${shape}<text x="${x}" y="${y}" text-anchor="middle" dominant-baseline="central" font-size="${CELL_SIZE_PX / 1.4}" font-weight="700" fill="${textColor}">${escapeXml(toRune(bullet.letter))}</text>`;
}

function stationSvg(station: MapStation): string {
    const bullets = stationBullets(station);
    if (bullets.length === 0) return "";
    const coordinates = bullets.map((bullet) => bullet.coordinate);
    const trunk = coordinates.slice(1).map((point, index) => {
        const start = coordinates[index];
        return `<path d="M ${start.x * CELL_SIZE_PX} ${start.y * CELL_SIZE_PX} L ${point.x * CELL_SIZE_PX} ${point.y * CELL_SIZE_PX}" stroke="${Color.BLACK}" stroke-width="${CELL_SIZE_PX / 2}"/>`;
    }).join("");
    const label = station.name
        ? `<text x="${coordinates[0].x * CELL_SIZE_PX}" y="${(coordinates[0].y - 1) * CELL_SIZE_PX}" font-family="Inter, Arial, sans-serif" font-size="16" dominant-baseline="central">${escapeXml(station.name)}</text>`
        : "";
    return `${trunk}${bullets.map(bulletSvg).join("")}${label}`;
}

function documentCoordinates(document: MapDocument): Array<{ x: number; y: number }> {
    return [
        ...document.stations.flatMap((station) => station.bullets.map((bullet) => bullet.coordinate)),
        ...document.lines.flatMap((line) => line.points),
        ...document.tiles.map(({ coordinate }) => coordinate),
    ];
}

function stationAnchor(station: MapStation) {
    return stationBullets(station)[0]?.coordinate;
}

function transferSvg(document: MapDocument): string {
    return document.transfers.flatMap((transfer) => {
        const stations = transfer.stationIds
            .map((id) => document.stations.find((station) => station.id === id))
            .filter((station): station is MapStation => !!station && station.bullets.length > 0);
        const pairs = transfer.kind === "intra"
            ? stations.flatMap((station) => {
                  const bullets = stationBullets(station);
                  return bullets.slice(1).map((bullet, index) => [bullets[index].coordinate, bullet.coordinate] as const);
              })
            : stations.slice(1).flatMap((station, index) => {
                  const start = stationAnchor(stations[index]);
                  const end = stationAnchor(station);
                  return start && end ? [[start, end] as const] : [];
              });

        return pairs.map(([start, end]) => {
            const x1 = start.x * CELL_SIZE_PX;
            const y1 = start.y * CELL_SIZE_PX;
            const x2 = end.x * CELL_SIZE_PX;
            const y2 = end.y * CELL_SIZE_PX;
            if (transfer.kind === "blob") {
                return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${Color.BLACK}" stroke-width="${LINE_WIDTH * 1.5}" stroke-linecap="round"/><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${Color.WHITE}" stroke-width="${LINE_WIDTH * 1.25}" stroke-linecap="round"/>`;
            }
            const width = transfer.kind === "intra" ? LINE_WIDTH / 2 : CELL_SIZE_PX / 8;
            const dash = transfer.kind === "dotted" ? ` stroke-dasharray="${CELL_SIZE_PX / 8} ${CELL_SIZE_PX / 4}"` : "";
            return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${Color.BLACK}" stroke-width="${width}"${dash} stroke-linecap="round"/>`;
        });
    }).join("");
}

export function mapDocumentToSvg(document: MapDocument): string {
    const points = documentCoordinates(document);
    const minimumX = Math.min(0, ...points.map((point) => point.x * CELL_SIZE_PX)) - CELL_SIZE_PX;
    const minimumY = Math.min(0, ...points.map((point) => point.y * CELL_SIZE_PX - CELL_SIZE_PX)) - CELL_SIZE_PX;
    const labelWidth = Math.max(
        0,
        ...document.stations.map((station) => {
            const anchor = stationAnchor(station);
            return anchor && station.name ? anchor.x * CELL_SIZE_PX + station.name.length * 9.6 : 0;
        }),
    );
    const maximumX = Math.max(CELL_SIZE_PX, labelWidth, ...points.map((point) => point.x * CELL_SIZE_PX)) + CELL_SIZE_PX;
    const maximumY = Math.max(CELL_SIZE_PX, ...points.map((point) => point.y * CELL_SIZE_PX + CELL_SIZE_PX)) + CELL_SIZE_PX;
    const width = maximumX - minimumX;
    const height = maximumY - minimumY;
    const tiles = document.tiles.map(({ coordinate, kind }) => {
        const x = coordinate.x * CELL_SIZE_PX - CELL_SIZE_PX / 2;
        const y = coordinate.y * CELL_SIZE_PX - CELL_SIZE_PX / 2;
        return `<rect x="${x}" y="${y}" width="${CELL_SIZE_PX}" height="${CELL_SIZE_PX}" fill="${tileColors[kind]}"/>`;
    }).join("");
    const lines = document.lines.map((line) => {
        const path = line.points.map((point, index) =>
            `${index === 0 ? "M" : "L"} ${point.x * CELL_SIZE_PX} ${point.y * CELL_SIZE_PX}`,
        ).join(" ");
        const stroke = line.kind === "other-rail" ? NYCT.LIGHT_GRAY : escapeXml(line.color);
        const strokeWidth = line.kind === "other-rail" ? LINE_WIDTH / 2 : LINE_WIDTH;
        return `<path d="${path}" fill="none" stroke="${stroke}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/>`;
    }).join("");
    const transfers = transferSvg(document);

    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${minimumX} ${minimumY} ${width} ${height}"><title>${escapeXml(document.metadata.name)}</title><rect x="${minimumX}" y="${minimumY}" width="${width}" height="${height}" fill="${Color.WHITE}"/>${tiles}${lines}${transfers}${document.stations.map(stationSvg).join("")}</svg>`;
}
