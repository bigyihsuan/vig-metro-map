import { useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import { lineOutlineData } from "../../components/linePathData";
import BlobShape from "../../components/BlobShape";
import { StationLabelView } from "../../components/Station";
import StationAnchorMarker from "../../components/StationAnchorMarker";
import { transferOutlineData, transferPathData } from "../../components/transferPathData";
import {
    BLOB_HALF_WIDTH,
    CELL_PX,
    DOTTED_TRANSFER_WIDTH,
    LINE_WIDTH,
    P_PX,
    THIN_TRANSFER_WIDTH,
    U_PX,
} from "../../constants/units";
import type { MapDocument } from "../../model/document";
import { getBullet, getBulletStation, getLine, getStation, getTransfer } from "../../model/elementRef";
import { linePaths } from "../../model/line";
import type { LinePath } from "../../model/linePath";
import type { Position } from "../../model/point";
import type { Selection } from "../../model/selection";
import { bulletPositions, slotPosition, type Station, type StationLabel } from "../../model/station";
import { pathStrokes, transferPath, transferPositions, type Transfer } from "../../model/transfer";
import { Color } from "../../constants/colors";
import LabelAnchor from "../addStation/LabelAnchor";

const STROKE_PX = P_PX / 2;
/** Gap between the selected element's edge and the highlight's stroke. */
const GAP_PX = P_PX / 2;

/** Stroke props shared by every highlight: a dashed line in the theme's primary color. */
function useHighlightStroke() {
    return {
        fill: "none",
        stroke: Color.BLACK,
        strokeWidth: STROKE_PX,
        strokeDasharray: `${P_PX} ${P_PX / 2}`,
    } as const;
}

type BulletHighlightProps = {
    position: Position;
    /** The bullet's width across, in units of `u`. Default 1, the size of a station's bullet. */
    diameter?: number;
};

/** A dashed ring around the bullet at the given position. */
export function BulletHighlight({ position, diameter = 1 }: BulletHighlightProps): JSX.Element {
    const stroke = useHighlightStroke();
    return (
        <circle
            cx={position.x * CELL_PX}
            cy={position.y * CELL_PX}
            r={(diameter * U_PX) / 2 + GAP_PX + STROKE_PX / 2}
            {...stroke}
        />
    );
}

/** A dashed outline around a line, following its turn and round at the ends as the line is. */
function LineHighlight({ path }: { path: LinePath }): JSX.Element {
    const stroke = useHighlightStroke();
    return (
        <path
            d={lineOutlineData(path, LINE_WIDTH / 2 + GAP_PX + STROKE_PX / 2)}
            {...stroke}
        />
    );
}

/** How much less than the gap the mask of a transfer's outline covers, so that it does not eat into the outline's edge. */
const MASK_SLACK_PX = 0.5;

/** A dashed outline around a transfer between stations, and around each bullet it joins, unless it is a blob, whose outline goes around them. */
export function TransferHighlight({
    document,
    transfer,
}: {
    document: MapDocument;
    transfer: Transfer;
}): JSX.Element | null {
    const maskId = useId();
    const stroke = useHighlightStroke();
    const path = transferPath(document, transfer);
    if (!path) return null;
    const positions = transfer.kind === "blob" ? [] : (transferPositions(document, transfer) ?? []);
    const halfWidth = {
        thin: THIN_TRANSFER_WIDTH / 2,
        dotted: DOTTED_TRANSFER_WIDTH / 2,
        blob: BLOB_HALF_WIDTH,
    }[path.kind];
    const insideHalfWidth = halfWidth + GAP_PX - MASK_SLACK_PX;

    // Given in full, as the default is measured from the path's box, which has no height or width if it is straight.
    const points = pathStrokes(path).flat();
    const [xs, ys] = [points.map((p) => p.x), points.map((p) => p.y)];
    const [left, top] = [Math.min(...xs) - 1, Math.min(...ys) - 1];
    const area = {
        x: left * CELL_PX,
        y: top * CELL_PX,
        width: (Math.max(...xs) + 1 - left) * CELL_PX,
        height: (Math.max(...ys) + 1 - top) * CELL_PX,
    };
    return (
        <>
            {/* Leaves out what is inside of the outline, where parts of it run into each other, or over the bullets. */}
            <mask
                id={maskId}
                maskUnits="userSpaceOnUse"
                {...area}
            >
                <rect
                    {...area}
                    fill={Color.WHITE}
                />
                {path.kind === "blob" ? (
                    <BlobShape
                        spine={path.spine}
                        halfWidthPx={insideHalfWidth}
                        color={Color.BLACK}
                    />
                ) : (
                    <path
                        d={transferPathData(path)}
                        fill="none"
                        stroke={Color.BLACK}
                        strokeWidth={insideHalfWidth * 2}
                    />
                )}
                {positions.map((p, i) => (
                    <circle
                        key={i}
                        cx={p.x * CELL_PX}
                        cy={p.y * CELL_PX}
                        r={U_PX / 2 + GAP_PX + STROKE_PX}
                        fill={Color.BLACK}
                    />
                ))}
            </mask>
            <g mask={`url(#${maskId})`}>
                <path
                    d={transferOutlineData(path, halfWidth + GAP_PX + STROKE_PX / 2)}
                    {...stroke}
                />
            </g>
            {positions.map((position, i) => (
                <BulletHighlight
                    key={i}
                    position={position}
                />
            ))}
        </>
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
                visibility="hidden"
            >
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

type StationHighlightProps = {
    station: Station;
    /** Outlines the label even if it is hidden, for tools that show it as a ghost. */
    showHiddenLabel?: boolean;
};

/** Outlines every bullet of a station and its label, unless that is hidden. */
export function StationHighlight({ station, showHiddenLabel = false }: StationHighlightProps): JSX.Element {
    return (
        <>
            {bulletPositions(station).map((position, i) => (
                <BulletHighlight
                    key={station.bullets[i].id}
                    position={position}
                />
            ))}
            {(!station.label.hidden || showHiddenLabel) && <LabelHighlight label={station.label} />}
        </>
    );
}

/**
 * Outlines the selection on the map: the selected element, or every station of
 * a group. A selected station's anchor is marked too, and the point its label is
 * aligned to; if its label is hidden, its bullets are outlined instead.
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
                    {station.label.hidden ? (
                        <StationHighlight station={station} />
                    ) : (
                        <>
                            <LabelAnchor point={station.label.point} />
                            <LabelHighlight label={station.label} />
                        </>
                    )}
                </>
            )
        );
    }
    if (selected.kind === "line") {
        const line = getLine(document, selected);
        const path = line && linePaths(document).get(line.id);
        return path && <LineHighlight path={path} />;
    }
    if (selected.kind === "transfer") {
        const transfer = getTransfer(document, selected);
        return (
            transfer && (
                <TransferHighlight
                    document={document}
                    transfer={transfer}
                />
            )
        );
    }
    const bullet = getBullet(document, selected);
    const station = bullet && getBulletStation(document, bullet);
    return station && <BulletHighlight position={slotPosition(station, bullet.point)} />;
}
