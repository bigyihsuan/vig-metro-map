import { useTheme } from "@mui/material/styles";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import { StationLabelView } from "../../components/Station";
import StationAnchorMarker from "../../components/StationAnchorMarker";
import { CELL_PX, LINE_WIDTH, P_PX, U_PX } from "../../constants/units";
import type { MapDocument } from "../../model/document";
import { getBullet, getBulletStation, getLine, getStation } from "../../model/elementRef";
import { lineEnds, type LineEnds } from "../../model/line";
import { distance, type Position } from "../../model/point";
import type { Selection } from "../../model/selection";
import { bulletPositions, slotPosition, type Station, type StationLabel } from "../../model/station";

const STROKE_PX = P_PX / 2;
/** Gap between the selected element's edge and the highlight's stroke. */
const GAP_PX = P_PX / 2;

/** Stroke props shared by every highlight: a dashed line in the theme's primary color. */
function useHighlightStroke() {
    const theme = useTheme();
    return {
        fill: "none",
        stroke: theme.palette.primary.main,
        strokeWidth: STROKE_PX,
        strokeDasharray: `${P_PX} ${P_PX / 2}`,
    } as const;
}

/** A dashed ring around the bullet at the given position. */
export function BulletHighlight({ position }: { position: Position }): JSX.Element {
    const stroke = useHighlightStroke();
    return (
        <circle
            cx={position.x * CELL_PX}
            cy={position.y * CELL_PX}
            r={U_PX / 2 + GAP_PX + STROKE_PX / 2}
            {...stroke}
        />
    );
}

/** A dashed outline around a line, round at the ends as the line is. */
function LineHighlight({ ends: { from, to } }: { ends: LineEnds }): JSX.Element {
    const stroke = useHighlightStroke();
    const r = LINE_WIDTH / 2 + GAP_PX + STROKE_PX / 2;
    const angle = (Math.atan2(to.y - from.y, to.x - from.x) * 180) / Math.PI;
    return (
        <rect
            transform={`translate(${from.x * CELL_PX} ${from.y * CELL_PX}) rotate(${angle})`}
            x={-r}
            y={-r}
            width={distance(from, to) * CELL_PX + r * 2}
            height={r * 2}
            rx={r}
            {...stroke}
        />
    );
}

type Box = { x: number; y: number; width: number; height: number };

/** A dashed box around a station label, sized to its rendered text. */
export function LabelHighlight({ label }: { label: StationLabel }): JSX.Element {
    const stroke = useHighlightStroke();
    const measureRef = useRef<SVGGElement>(null);
    const [box, setBox] = useState<Box | null>(null);

    // Measure a hidden copy of the label, again whenever a web font finishes
    // loading, since that changes the text's size.
    useLayoutEffect(() => {
        const measure = () => {
            const el = measureRef.current;
            if (!el) return;
            const { x, y, width, height } = el.getBBox();
            setBox({ x, y, width, height });
        };
        measure();
        document.fonts.addEventListener("loadingdone", measure);
        return () => document.fonts.removeEventListener("loadingdone", measure);
    }, [label.name, label.point.x, label.point.y, label.align?.horizontal, label.align?.vertical]);

    const inset = GAP_PX + STROKE_PX / 2;
    return (
        <>
            <g
                ref={measureRef}
                visibility="hidden">
                <StationLabelView label={label} />
            </g>
            {box && (
                <rect
                    x={box.x - inset}
                    y={box.y - inset}
                    width={box.width + inset * 2}
                    height={box.height + inset * 2}
                    rx={P_PX}
                    {...stroke}
                />
            )}
        </>
    );
}

/** Outlines every bullet of a station and its label. */
export function StationHighlight({ station }: { station: Station }): JSX.Element {
    return (
        <>
            {bulletPositions(station).map((position, i) => (
                <BulletHighlight
                    key={station.bullets[i].id}
                    position={position}
                />
            ))}
            <LabelHighlight label={station.label} />
        </>
    );
}

/**
 * Outlines the selection on the map: the selected element, or every station of
 * a group. A selected station's anchor is marked too.
 */
export default function SelectionHighlight({
    document,
    selected,
}: {
    document: MapDocument;
    selected: Selection;
}): ReactNode {
    if (selected.kind === "stations") {
        return document.stations
            .filter((s) => selected.stations.includes(s.id))
            .map((s) => (
                <StationHighlight
                    key={s.id}
                    station={s}
                />
            ));
    }
    if (selected.kind === "stationLabel") {
        const station = getStation(document, selected);
        return (
            station && (
                <>
                    <StationAnchorMarker point={station.anchor} />
                    <LabelHighlight label={station.label} />
                </>
            )
        );
    }
    if (selected.kind === "line") {
        const line = getLine(document, selected);
        const ends = line && lineEnds(document, line);
        return ends && <LineHighlight ends={ends} />;
    }
    const bullet = getBullet(document, selected);
    const station = bullet && getBulletStation(document, bullet);
    return station && <BulletHighlight position={slotPosition(station, bullet.point)} />;
}
