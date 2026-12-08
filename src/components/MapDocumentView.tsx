import type { JSX } from "react";
import { CELL_SIZE_PX, LINE_WIDTH } from "../constants";
import { Color, NYCT } from "../colors";
import type { MapDocument, MapStation, MapTile } from "../model/mapDocument";
import { useViewport } from "./ViewportContext";
import Station from "./station/Station";

const tileColors: Record<MapTile["kind"], string> = {
    "land-white": Color.WHITE,
    "land-tan": "#e9ddc7",
    water: "#b8d7e8",
    beach: "#efe2b3",
    park: "#c5d6b8",
    border: "#b8b8b8",
};

function stationAnchor(station: MapStation) {
    return station.bullets.map((bullet) => bullet.coordinate).toSorted((a, b) => a.x - b.x || a.y - b.y)[0];
}

export default function MapDocumentView({ document }: { document: MapDocument }): JSX.Element {
    const { scale, offsetX, offsetY } = useViewport();

    return (
        <svg
            aria-label={`${document.metadata.name} map`}
            style={{
                position: "absolute",
                inset: 0,
                width: "100vw",
                height: "100vh",
                zIndex: -1,
                pointerEvents: "none",
                overflow: "visible",
            }}
        >
            <g
                style={{
                    transform: `translate(calc(50vw + ${offsetX}px), calc(50vh + ${offsetY}px)) scale(${scale})`,
                    transformBox: "view-box",
                    transformOrigin: "0 0",
                }}
            >
                {document.tiles.map((tile) => {
                    return (
                        <rect
                            key={`tile-${tile.coordinate.x}-${tile.coordinate.y}`}
                            x={tile.coordinate.x * CELL_SIZE_PX - CELL_SIZE_PX / 2}
                            y={tile.coordinate.y * CELL_SIZE_PX - CELL_SIZE_PX / 2}
                            width={CELL_SIZE_PX}
                            height={CELL_SIZE_PX}
                            fill={tileColors[tile.kind]}
                        />
                    );
                })}
                {document.lines.map((line) => (
                    <path
                        key={line.id}
                        d={line.points
                            .map((point, index) => `${index === 0 ? "M" : "L"} ${point.x * CELL_SIZE_PX} ${point.y * CELL_SIZE_PX}`)
                            .join(" ")}
                        fill="none"
                        stroke={line.kind === "other-rail" ? NYCT.LIGHT_GRAY : line.color}
                        strokeWidth={line.kind === "other-rail" ? LINE_WIDTH / 2 : LINE_WIDTH}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                ))}
                {document.transfers.flatMap((transfer) => {
                    const stations = transfer.stationIds
                        .map((id) => document.stations.find((station) => station.id === id))
                        .filter((station): station is MapStation => !!station && station.bullets.length > 0);
                    const pairs = transfer.kind === "intra"
                        ? stations.flatMap((station) => station.bullets.slice(1).map((bullet, index) => [station.bullets[index].coordinate, bullet.coordinate] as const))
                        : stations.slice(1).map((station, index) => [stationAnchor(stations[index]), stationAnchor(station)] as const);

                    return pairs.map(([start, end], index) => {
                        const common = {
                            key: `${transfer.id}-${index}`,
                            x1: start.x * CELL_SIZE_PX,
                            y1: start.y * CELL_SIZE_PX,
                            x2: end.x * CELL_SIZE_PX,
                            y2: end.y * CELL_SIZE_PX,
                            fill: "none",
                        };

                        if (transfer.kind === "blob") {
                            return (
                                <g key={common.key}>
                                    <line
                                        {...common}
                                        stroke={Color.BLACK}
                                        strokeWidth={LINE_WIDTH * 1.5}
                                        strokeLinecap="round"
                                    />
                                    <line
                                        {...common}
                                        stroke={Color.WHITE}
                                        strokeWidth={LINE_WIDTH * 1.25}
                                        strokeLinecap="round"
                                    />
                                </g>
                            );
                        }
                        return (
                            <line
                                {...common}
                                stroke={Color.BLACK}
                                strokeWidth={transfer.kind === "intra" ? LINE_WIDTH / 2 : transfer.kind === "dotted" ? CELL_SIZE_PX / 8 : CELL_SIZE_PX / 8}
                                strokeDasharray={transfer.kind === "dotted" ? `${CELL_SIZE_PX / 8} ${CELL_SIZE_PX / 4}` : undefined}
                                strokeLinecap="round"
                            />
                        );
                    });
                })}
            </g>
            {document.stations.map((station) => (
                <Station key={station.id} id={station.id} name={station.name} bullets={station.bullets} />
            ))}
        </svg>
    );
}
