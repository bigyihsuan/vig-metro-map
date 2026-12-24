import { useState } from "react";
import StationView, { type StationGhost } from "../../components/Station";
import { STR_MOVE_DURING, STR_MOVE_DURING_BULLET, STR_MOVE_START, STR_MOVE_START_SHIFT } from "../../constants/strings";
import { elementRefAt } from "../../model/elementRef";
import { moveElement, moveSubjectStations, type MoveSubject } from "../../model/move";
import type { Point } from "../../model/point";
import type { Station } from "../../model/station";
import LabelAnchor from "../addStation/LabelAnchor";
import { BulletHighlight, LabelHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";

/** What is picked up, and the cell it was grabbed by. */
type Picked = {
    subject: MoveSubject;
    /** The cell under the pointer when it was picked up; it moves by the pointer's offset from here. */
    grab: Point;
};

type MoveOptions = {
    /**
     * IDs of stations to pick up together as the tool starts, when an
     * inspector starts it. Placing them then leaves the tool. Empty starts
     * with nothing picked up.
     */
    from: readonly string[];
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Move tool: clicking a bullet or station label picks it up, and Shift-clicking
 * either picks up its whole station. What is picked up follows the pointer by
 * the offset from the cell it was grabbed by, drawn translucent and outlined,
 * with the stations' transfer bars as they would be. A moving label shows the
 * same dotted anchor as when placing a station. Clicking a cell it may go
 * to puts it down there (see `moveElement`); elsewhere the cursor shows that it
 * cannot. The tool stays active for the next move, unless an inspector
 * started it carrying a station or group. Leaving the tool puts back whatever is picked up.
 */
export default function useMoveTool(
    { active, document, updateDocument, hoverCell, modifiers }: ToolContext,
    { from, onExit }: MoveOptions,
): ToolController {
    const [picked, setPicked] = useState<Picked | null>(null);
    /** Whether the tool has been active since it was last left, so `from` is picked up once per start. */
    const [started, setStarted] = useState(false);

    if (!active) {
        if (picked) setPicked(null);
        if (started) setStarted(false);
    } else if (!started) {
        setStarted(true);
        const group = document.stations.filter((s) => from.includes(s.id));
        if (group.length > 0) {
            setPicked({ subject: { kind: "stations", stations: from }, grab: topLeftBullet(group) });
        }
    }

    const stations = picked ? moveSubjectStations(document, picked.subject) : [];
    // What is picked up leaving the document drops it.
    if (picked && stations.length === 0) setPicked(null);

    const onCellClick = (point: Point, _client: { x: number; y: number }, target: Element) => {
        if (!active) return;
        if (!picked) {
            const ref = elementRefAt(target);
            const [owner] = ref ? moveSubjectStations(document, ref) : [];
            if (!ref || !owner) return;
            setPicked({ subject: modifiers.shift ? { kind: "stations", stations: [owner.id] } : ref, grab: point });
            return;
        }
        const offset = sub(point, picked.grab);
        if (!moveElement(document, picked.subject, offset)) return;
        updateDocument((doc) => moveElement(doc, picked.subject, offset) ?? doc);
        setPicked(null);
        // Started from an inspector, placing its station or group goes back to it.
        if (from.length > 0) onExit();
    };

    if (!active) return {};
    if (!picked || stations.length === 0)
        return { onCellClick, pickElements: true, hint: [STR_MOVE_START, STR_MOVE_START_SHIFT] };

    const { subject } = picked;
    const preview = hoverCell && moveElement(document, subject, sub(hoverCell, picked.grab));

    return {
        onCellClick,
        hint: subject.kind === "bullet" ? [STR_MOVE_DURING, STR_MOVE_DURING_BULLET] : [STR_MOVE_DURING],
        cursor: hoverCell ? (preview ? "grabbing" : "not-allowed") : undefined,
        hiddenStations: stations.map((s) => s.id),
        gridLayer: stations.map((station) => {
            /** The station as it would be put down here, or as it is when it cannot be. */
            const shown = preview?.stations.find((s) => s.id === station.id) ?? station;
            const moving = movingParts(subject, station, shown);
            return (
                <g key={station.id}>
                    {moving.label && <LabelAnchor point={shown.label.point} />}
                    <StationView
                        station={shown}
                        ghost={moving}
                    />
                    {shown.bullets
                        .filter((b) => moving.bullets.has(b.id))
                        .map((b) => (
                            <BulletHighlight
                                key={b.id}
                                point={b.point}
                            />
                        ))}
                    {moving.label && <LabelHighlight label={shown.label} />}
                </g>
            );
        }),
    };
}

/** The moving parts of a station: the subject, and a bullet it swaps places with. */
function movingParts(subject: MoveSubject, station: Station, shown: Station): StationGhost {
    if (subject.kind === "stations") {
        return { bullets: new Set(station.bullets.map((b) => b.id)), label: true, bars: true };
    }
    return {
        bullets: new Set(
            shown.bullets
                .filter(
                    (b, i) =>
                        (subject.kind === "bullet" && b.id === subject.id) ||
                        !samePoint(b.point, station.bullets[i].point),
                )
                .map((b) => b.id),
        ),
        label: subject.kind === "stationLabel",
        bars: subject.kind === "bullet",
    };
}

/** The top-left-most bullet's cell of a group: the handle of stations picked up from an inspector. */
function topLeftBullet(stations: Station[]): Point {
    return stations
        .flatMap((s) => s.bullets.map((b) => b.point))
        .reduce((best, p) => (p.y < best.y || (p.y === best.y && p.x < best.x) ? p : best));
}

function sub(a: Point, b: Point): Point {
    return { x: a.x - b.x, y: a.y - b.y };
}

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
