import { useEffect, useState } from "react";
import { elementExists, elementRefAt, encodeElementRef, type ElementRef } from "../../model/elementRef";
import type { Point } from "../../model/point";
import type { ToolContext, ToolController } from "../tool";
import Inspector from "./Inspector";
import SelectionHighlight from "./SelectionHighlight";

type InspectOptions = {
    /** Starts the Add Bullet tool for the station with this ID. */
    onAddBullet: (station: string) => void;
    /**
     * Keeps the selection while another tool is active, to show it again when
     * Inspect comes back, such as while adding bullets to the selected station.
     */
    keepSelection: boolean;
};

/**
 * Inspect tool, the default: clicking a bullet or station label selects it
 * and opens a dialog over the sidebar for its properties (all but its
 * position), which change the document live. Clicking empty map, the dialog's
 * close button, Enter or Escape closes it; clicking another element, or a
 * link in the dialog to a joined element (a bullet's station, a station's
 * bullets), switches to it. A station's dialog starts the Add Bullet tool for it.
 */
export default function useInspectTool(
    { active, document, updateDocument }: ToolContext,
    { onAddBullet, keepSelection }: InspectOptions,
): ToolController {
    const [selected, setSelected] = useState<ElementRef | null>(null);

    // Leaving the tool, or the element leaving the document, ends the selection,
    // except while `keepSelection` holds it for when the tool comes back.
    if (selected && ((!active && !keepSelection) || !elementExists(document, selected))) setSelected(null);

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
        gridLayer: selected && <SelectionHighlight document={document} selected={selected} />,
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
                    onDone={close}
                />
            ),
        },
    };
}
