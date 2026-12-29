import { useEffect, useState } from "react";
import { elementRefAt } from "../../model/elementRef";
import { splitLines } from "../../model/line";
import type { MoveSubject } from "../../model/move";
import type { Point } from "../../model/point";
import {
    encodeSelection,
    sameSelection,
    selectionInDocument,
    selectionStations,
    toggleStation,
    type Selection,
} from "../../model/selection";
import type { ToolContext, ToolController } from "../tool";
import Inspector from "./Inspector";
import SelectionHighlight from "./SelectionHighlight";

/** The dialog's title for each kind of selection. */
const TITLES: Record<Selection["kind"], string> = {
    bullet: "Bullet",
    stationLabel: "Station",
    line: "Line",
    transfer: "Transfer",
    stations: "Stations",
};

type InspectOptions = {
    /** Starts the Add Bullet tool for the station with this ID. */
    onAddBullet: (station: string) => void;
    /** Starts the Move tool carrying this. */
    onMove: (subject: MoveSubject) => void;
    /** Starts the Rotate tool for the stations with these IDs. */
    onRotate: (stations: readonly string[]) => void;
    /** Starts the Move Anchor tool for the station with this ID. */
    onMoveAnchor: (station: string) => void;
    /** Opens the dialog of the service with this ID. */
    onOpenService: (service: string) => void;
    /** Starts the Add Transfer tool adding a branch to the transfer with this ID. */
    onAddBranch: (transfer: string) => void;
    /** Starts the Add Blob tool adding a station to the blob transfer with this ID. */
    onAddToBlob: (transfer: string) => void;
    /**
     * What to select while another tool is active, to show its inspector when
     * Inspect comes back, such as the station the Add Bullet tool is adding
     * to. Null ends the selection instead.
     */
    returnTo: Selection | null;
};

/**
 * Inspect tool, the default: clicking a bullet, station label, line or transfer selects it
 * and opens a dialog over the sidebar for its properties (all but its
 * position), which change the document live. Shift-clicking a bullet or label
 * adds its whole station to a group selection, or takes it out again; a
 * group's dialog links to its stations. Clicking empty map, the dialog's
 * close button, Enter or Escape closes it; clicking another element, or a
 * link in the dialog to a joined element (a bullet's station, a station's
 * bullets, a group's stations), switches to it. A station's dialog starts the
 * Add Bullet and Move Anchor tools for it; a station's or a group's starts Move and Rotate for it.
 * A station's dialog links to its transfers, and a transfer's to its bullets or stations and to adding a branch or a station.
 * A line's dialog links to the dialog of its service, which is the Service tool's.
 * A station's dialog also starts Move for its label alone, and deletes the station, once the user confirms it in a pop-up.
 */
export default function useInspectTool(
    { active, document, updateDocument, modifiers }: ToolContext,
    { onAddBullet, onMove, onRotate, onMoveAnchor, onOpenService, onAddBranch, onAddToBlob, returnTo }: InspectOptions,
): ToolController {
    const [selected, setSelected] = useState<Selection | null>(null);

    // While another tool is active, the selection is `returnTo`. A new station
    // is not in the document until its first bullet is added.
    if (!active) {
        const want = selectionInDocument(document, returnTo);
        if (!sameSelection(selected, want)) setSelected(want);
    } else {
        // What leaves the document leaves the selection.
        const present = selectionInDocument(document, selected);
        if (!sameSelection(selected, present)) setSelected(present);
    }

    useEffect(() => {
        if (!active || !selected) return;
        const onKeyDown = (e: globalThis.KeyboardEvent) => {
            if (e.key === "Escape") setSelected(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [active, selected]);

    // A bullet's symbol may have been changed to that of a line it is on. The
    // line is divided there only once the bullet is no longer inspected, since
    // a half-typed symbol could match the wrong line.
    const inspectedBullet = active && selected?.kind === "bullet" ? selected.id : null;
    useEffect(() => {
        if (!inspectedBullet) return;
        return () =>
            updateDocument((doc) =>
                splitLines(doc, new Set(selectionStations(doc, { kind: "bullet", id: inspectedBullet }))),
            );
    }, [inspectedBullet, updateDocument]);

    const onCellClick = (_point: Point, _client: { x: number; y: number }, target: Element) => {
        if (!active) return;
        const ref = elementRefAt(target);
        if (!modifiers.shift) {
            setSelected(ref);
            return;
        }
        // Shift-clicking empty map keeps the group.
        const [station] = ref ? selectionStations(document, ref) : [];
        if (station) setSelected(toggleStation(document, selected, station));
    };

    const close = () => setSelected(null);

    if (!active) return {};

    return {
        onCellClick,
        pickElements: true,
        gridLayer: selected && (
            <SelectionHighlight
                document={document}
                selected={selected}
            />
        ),
        sidebarPanel: selected && {
            title: TITLES[selected.kind],
            onClose: close,
            content: (
                // Keyed by selection, so switching starts the fields afresh.
                <Inspector
                    key={encodeSelection(selected)}
                    document={document}
                    selected={selected}
                    updateDocument={updateDocument}
                    onSelect={setSelected}
                    onAddBullet={onAddBullet}
                    onMove={onMove}
                    onRotate={onRotate}
                    onMoveAnchor={onMoveAnchor}
                    onOpenService={onOpenService}
                    onAddBranch={onAddBranch}
                    onAddToBlob={onAddToBlob}
                    onDone={close}
                />
            ),
        },
    };
}
