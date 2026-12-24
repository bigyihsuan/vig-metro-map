import { useEffect, useState } from "react";
import { elementExists, elementRefAt, encodeElementRef, type ElementRef } from "../../model/elementRef";
import type { Point } from "../../model/point";
import type { ToolContext, ToolController } from "../tool";
import Inspector from "./Inspector";
import SelectionHighlight from "./SelectionHighlight";

type InspectOptions = {
    /** Starts the Add Bullet tool for the station with this ID. */
    onAddBullet: (station: string) => void;
    /** Starts the Move tool carrying the station with this ID. */
    onMoveStation: (station: string) => void;
    /**
     * ID of a station to select while another tool is active, to show its
     * inspector when Inspect comes back, such as the station the Add Bullet
     * tool is adding to. Null ends the selection instead.
     */
    returnTo: string | null;
};

/**
 * Inspect tool, the default: clicking a bullet or station label selects it
 * and opens a dialog over the sidebar for its properties (all but its
 * position), which change the document live. Clicking empty map, the dialog's
 * close button, Enter or Escape closes it; clicking another element, or a
 * link in the dialog to a joined element (a bullet's station, a station's
 * bullets), switches to it. A station's dialog starts the Add Bullet tool for
 * it, and the Move tool carrying it.
 */
export default function useInspectTool(
    { active, document, updateDocument }: ToolContext,
    { onAddBullet, onMoveStation, returnTo }: InspectOptions,
): ToolController {
    const [selected, setSelected] = useState<ElementRef | null>(null);

    // While another tool is active, the selection is the `returnTo` station, if any.
    if (!active) {
        const ref: ElementRef | null = returnTo === null ? null : { kind: "stationLabel", station: returnTo };
        // A new station is not in the document until its first bullet is added.
        const want = ref && elementExists(document, ref) ? ref : null;
        if (!sameRef(selected, want)) setSelected(want);
    }
    // The element leaving the document ends the selection.
    if (selected && !elementExists(document, selected)) setSelected(null);

    useEffect(() => {
        if (!active || !selected) return;
        const onKeyDown = (e: globalThis.KeyboardEvent) => {
            if (e.key === "Escape") setSelected(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [active, selected]);

    const onCellClick = (_point: Point, _client: { x: number; y: number }, target: Element) => {
        if (!active) return;
        setSelected(elementRefAt(target));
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
            title: selected.kind === "stationLabel" ? "Station" : "Bullet",
            onClose: close,
            content: (
                // Keyed by element, so switching elements starts the fields afresh.
                <Inspector
                    key={encodeElementRef(selected)}
                    document={document}
                    selected={selected}
                    updateDocument={updateDocument}
                    onSelect={setSelected}
                    onAddBullet={onAddBullet}
                    onMoveStation={onMoveStation}
                    onDone={close}
                />
            ),
        },
    };
}

function sameRef(a: ElementRef | null, b: ElementRef | null): boolean {
    return a === b || (a !== null && b !== null && encodeElementRef(a) === encodeElementRef(b));
}
