import { useState } from "react";
import { STR_BLOB_JOIN, STR_BLOB_NEXT, STR_BLOB_START } from "../../constants/strings";
import { elementRefAt, getTransfer } from "../../model/elementRef";
import { bulletAt } from "../../model/line";
import type { Point, Position } from "../../model/point";
import { selectionStations } from "../../model/selection";
import { joinInBlob } from "../../model/transfer";
import { StationHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";

type AddBlobOptions = {
    /**
     * ID of the blob transfer to add a station to, when its inspector starts the
     * tool. Adding it then leaves the tool. Null starts with nothing picked.
     */
    blob: string | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Add Blob tool: clicking a station, by a bullet or its label, picks it, and clicking more
 * stations joins each to it in one blob transfer (see `joinInBlob`), which is shown while the pointer is on their
 * bullets. Clicking empty map lets go of the blob, to start another. A blob's
 * inspector can start the tool to add one station to it.
 */
export default function useAddBlobTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { blob, onExit }: AddBlobOptions,
): ToolController {
    /** ID of the station that the next ones are joined to. */
    const [picked, setPicked] = useState<string | null>(null);

    if (!active && picked) setPicked(null);
    if (!active) return {};

    const existing = blob === null ? undefined : getTransfer(document, { kind: "transfer", id: blob });
    const start = picked ?? (existing?.kind === "blob" ? existing.stations[0] : null);

    const onCellClick = (_point: Point, _client: { x: number; y: number }, target: Element, position: Position) => {
        const ref = elementRefAt(target);
        const [clicked] = ref ? selectionStations(document, ref) : [];
        const station = bulletAt(document, position)?.station ?? clicked;
        if (station === undefined) {
            setPicked(null);
            return;
        }
        if (start === null) {
            setPicked(station);
            return;
        }
        if (joinInBlob(document, start, station) === document) return;
        updateDocument((doc) => joinInBlob(doc, start, station));
        // Started from an inspector, adding the station goes back to it.
        if (blob !== null) onExit();
    };

    const hovered = hoverPosition ? bulletAt(document, hoverPosition)?.station : undefined;
    const joined = start !== null && hovered !== undefined ? joinInBlob(document, start, hovered) : document;
    const blocked = start !== null && hovered !== undefined && joined === document;
    const station = document.stations.find((s) => s.id === start);
    return {
        onCellClick,
        pickElements: !blocked,
        cursor: blocked ? "not-allowed" : undefined,
        hint: start === null ? [STR_BLOB_START] : blob === null ? [STR_BLOB_JOIN, STR_BLOB_NEXT] : [STR_BLOB_JOIN],
        // The blob as it would be, drawn beneath the stations as it will be.
        preview: joined === document ? null : joined,
        gridLayer: station && <StationHighlight station={station} />,
    };
}
