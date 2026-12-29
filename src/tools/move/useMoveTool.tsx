import { useState } from "react";
import BigBulletView from "../../components/BigBullet";
import StationView, { type StationGhost } from "../../components/Station";
import { STR_MOVE_DURING, STR_MOVE_DURING_BULLET, STR_MOVE_START, STR_MOVE_START_SHIFT } from "../../constants/strings";
import { elementRefAt } from "../../model/elementRef";
import { moveElementTo, moveSubjectStations, type MoveSubject } from "../../model/move";
import { cellAt, type Point, type Position } from "../../model/point";
import { BIG_BULLET_DIAMETER, bigBulletAt, getService, moveBigBullet, type BigBulletRef } from "../../model/service";
import { slotPosition, type Station } from "../../model/station";
import LabelAnchor from "../addStation/LabelAnchor";
import { BulletHighlight, LabelHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";

/** What is picked up, and the cell it is held by. */
type Picked = {
    subject: MoveSubject;
    /**
     * The cell that stays under the pointer, which `moveElementTo` measures
     * from: a label's anchor, or else the cell clicked to pick it up.
     */
    grab: Point;
};

/** A big bullet that is picked up, and the cell it was clicked on, which stays under the pointer. */
type PickedBigBullet = { bullet: BigBulletRef; grab: Point };

type MoveOptions = {
    /**
     * What to pick up as the tool starts, when an inspector starts it.
     * Placing it then leaves the tool. Null starts with nothing picked up.
     */
    from: MoveSubject | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Move tool: clicking a bullet or station label picks it up, and Shift-clicking
 * either picks up its whole station. Clicking a service's big bullet picks that
 * up, to go where one may be placed (see `moveBigBullet`). What is picked up follows the pointer (see
 * `moveElementTo`), drawn translucent and outlined,
 * with the stations' transfer bars as they would be. A moving label shows the
 * same dotted anchor as when placing a station, and moved on its own is held by
 * it. Clicking where it may go
 * puts it down there; elsewhere the cursor shows that it
 * cannot. The tool stays active for the next move, unless an inspector
 * started it carrying a station, its label or a group. Leaving the tool puts back whatever is picked up.
 */
export default function useMoveTool(
    { active, document, updateDocument, hoverPosition, modifiers }: ToolContext,
    { from, onExit }: MoveOptions,
): ToolController {
    const [picked, setPicked] = useState<Picked | null>(null);
    /** Set instead of `picked` while a big bullet is what is picked up. */
    const [pickedBig, setPickedBig] = useState<PickedBigBullet | null>(null);
    /** Whether the tool has been active since it was last left, so `from` is picked up once per start. */
    const [started, setStarted] = useState(false);

    if (!active) {
        if (picked) setPicked(null);
        if (pickedBig) setPickedBig(null);
        if (started) setStarted(false);
    } else if (!started) {
        setStarted(true);
        const group = from ? moveSubjectStations(document, from) : [];
        if (from && group.length > 0) {
            setPicked({
                subject: from,
                grab: from.kind === "stationLabel" ? group[0].label.point : topLeftAnchor(group),
            });
        }
    }

    const stations = picked ? moveSubjectStations(document, picked.subject) : [];
    // What is picked up leaving the document drops it.
    if (picked && stations.length === 0) setPicked(null);

    const onCellClick = (point: Point, _client: { x: number; y: number }, target: Element, position: Position) => {
        if (!active) return;
        if (pickedBig) {
            const to = bigBulletTarget(pickedBig, position);
            if (!moveBigBullet(document, pickedBig.bullet, to)) return;
            updateDocument((doc) => moveBigBullet(doc, pickedBig.bullet, to) ?? doc);
            setPickedBig(null);
            return;
        }
        if (!picked) {
            const ref = elementRefAt(target);
            // Stations are drawn over big bullets, so they are picked first.
            const bigBullet = ref ? undefined : bigBulletAt(document, position);
            if (bigBullet) {
                setPickedBig({ bullet: bigBullet, grab: point });
                return;
            }
            const [owner] = ref ? moveSubjectStations(document, ref) : [];
            if (!ref || !owner) return;
            if (modifiers.shift) {
                setPicked({ subject: { kind: "stations", stations: [owner.id] }, grab: point });
            } else {
                // A label is held by its anchor, wherever on its text it was clicked.
                setPicked({ subject: ref, grab: ref.kind === "stationLabel" ? owner.label.point : point });
            }
            return;
        }
        if (!moveElementTo(document, picked.subject, picked.grab, position)) return;
        updateDocument((doc) => moveElementTo(doc, picked.subject, picked.grab, position) ?? doc);
        setPicked(null);
        // Started from an inspector, placing what it carried goes back to it.
        if (from) onExit();
    };

    if (!active) return {};

    const bigService = pickedBig && getService(document, pickedBig.bullet.service);
    if (pickedBig && bigService) {
        const to = hoverPosition && bigBulletTarget(pickedBig, hoverPosition);
        const allowed = to !== null && moveBigBullet(document, pickedBig.bullet, to) !== null;
        /** Where it would be put down, or where it is when it cannot be. */
        const shown = allowed ? to : pickedBig.bullet.point;
        return {
            onCellClick,
            hint: [STR_MOVE_DURING],
            cursor: to ? (allowed ? "grabbing" : "not-allowed") : undefined,
            hiddenBigBullet: pickedBig.bullet,
            gridLayer: (
                <>
                    <BigBulletView
                        service={bigService}
                        point={shown}
                        ghost
                    />
                    <BulletHighlight
                        position={shown}
                        diameter={BIG_BULLET_DIAMETER}
                    />
                </>
            ),
        };
    }

    if (!picked || stations.length === 0) {
        return {
            onCellClick,
            pickElements: true,
            // Big bullets are not tagged as elements, so `pickElements` does not cover them.
            cursor: hoverPosition && bigBulletAt(document, hoverPosition) ? "pointer" : undefined,
            hint: [STR_MOVE_START, STR_MOVE_START_SHIFT],
        };
    }

    const { subject } = picked;
    const preview = hoverPosition && moveElementTo(document, subject, picked.grab, hoverPosition);

    return {
        onCellClick,
        hint: subject.kind === "bullet" ? [STR_MOVE_DURING, STR_MOVE_DURING_BULLET] : [STR_MOVE_DURING],
        cursor: hoverPosition ? (preview ? "grabbing" : "not-allowed") : undefined,
        preview,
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
                        showHiddenLabel
                    />
                    {shown.bullets
                        .filter((b) => moving.bullets.has(b.id))
                        .map((b) => (
                            <BulletHighlight
                                key={b.id}
                                position={slotPosition(shown, b.point)}
                            />
                        ))}
                    {moving.label && <LabelHighlight label={shown.label} />}
                </g>
            );
        }),
    };
}

/** The cell a picked up big bullet would go to with the pointer at `target`: it moves as far as the pointer has. */
function bigBulletTarget({ bullet, grab }: PickedBigBullet, target: Position): Point {
    const cell = cellAt(target);
    return { x: bullet.point.x + cell.x - grab.x, y: bullet.point.y + cell.y - grab.y };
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

/** The top-left-most anchor of a group: the handle of stations picked up from an inspector. */
function topLeftAnchor(stations: Station[]): Point {
    return stations
        .map((s) => s.anchor)
        .reduce((best, p) => (p.y < best.y || (p.y === best.y && p.x < best.x) ? p : best));
}

function samePoint(a: Point, b: Point): boolean {
    return a.x === b.x && a.y === b.y;
}
