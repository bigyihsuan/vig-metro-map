import { useState } from "react";
import StationView, { type StationGhost } from "../../components/Station";
import { elementRefAt } from "../../model/elementRef";
import { moveElement, moveSubjectStation, type MoveSubject } from "../../model/move";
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
     * ID of a station to pick up as the tool starts, when a station's
     * inspector starts it. Placing it then leaves the tool. Null starts with
     * nothing picked up.
     */
    from: string | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Move tool: clicking a bullet or station label picks it up, and Shift-clicking
 * either picks up its whole station. What is picked up follows the pointer by
 * the offset from the cell it was grabbed by, drawn translucent and outlined,
 * with the station's transfer bars as they would be. A moving label shows the
 * same dotted anchor as when placing a station. Clicking a cell it may go
 * to puts it down there (see `moveElement`); elsewhere the cursor shows that it
 * cannot. The tool stays active for the next move, unless a station's inspector
 * started it. Leaving the tool puts back whatever is picked up.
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
        const station = from === null ? undefined : document.stations.find((s) => s.id === from);
        if (station) setPicked({ subject: { kind: "station", station: station.id }, grab: topLeftBullet(station) });
    }

    const station = picked ? moveSubjectStation(document, picked.subject) : undefined;
    // What is picked up leaving the document drops it.
    if (picked && !station) setPicked(null);

    const onCellClick = (point: Point, _client: { x: number; y: number }, target: Element) => {
        if (!active) return;
        if (!picked) {
            const ref = elementRefAt(target);
            const owner = ref && moveSubjectStation(document, ref);
            if (!ref || !owner) return;
            setPicked({ subject: modifiers.shift ? { kind: "station", station: owner.id } : ref, grab: point });
            return;
        }
        const offset = sub(point, picked.grab);
        if (!moveElement(document, picked.subject, offset)) return;
        updateDocument((doc) => moveElement(doc, picked.subject, offset) ?? doc);
        setPicked(null);
        // Started from a station's inspector, placing the station goes back to it.
        if (from !== null) onExit();
    };

    if (!active) return {};
    if (!picked || !station) return { onCellClick, pickElements: true };

    const { subject } = picked;
    const preview = hoverCell && moveElement(document, subject, sub(hoverCell, picked.grab));
    /** The station as it would be put down here, or as it is when it cannot be. */
    const shown = preview?.stations.find((s) => s.id === station.id) ?? station;

    // The moving parts: the subject, and a bullet it swaps places with.
    const moving: StationGhost = {
        bullets: new Set(
            subject.kind === "station"
                ? station.bullets.map((b) => b.id)
                : shown.bullets
                      .filter(
                          (b, i) =>
                              (subject.kind === "bullet" && b.id === subject.id) ||
                              !samePoint(b.point, station.bullets[i].point),
                      )
                      .map((b) => b.id),
        ),
        label: subject.kind !== "bullet",
        bars: subject.kind !== "stationLabel",
    };

    return {
        onCellClick,
        cursor: hoverCell ? (preview ? "grabbing" : "not-allowed") : undefined,
        hiddenStation: station.id,
        gridLayer: (
            <>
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
            </>
        ),
    };
}

/** The top-left-most bullet's cell: the handle of a station picked up from its inspector. */
function topLeftBullet(station: Station): Point {
    return station.bullets
        .map((b) => b.point)
        .reduce((best, p) => (p.y < best.y || (p.y === best.y && p.x < best.x) ? p : best));
}

function sub(a: Point, b: Point): Point {
    return { x: a.x - b.x, y: a.y - b.y };
}

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
