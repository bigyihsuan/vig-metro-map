import { useState } from "react";
import StationView from "../../components/Station";
import { STR_ROTATE_DURING, STR_ROTATE_PIVOT, STR_ROTATE_START, STR_ROTATE_START_SHIFT } from "../../constants/strings";
import { elementRefAt } from "../../model/elementRef";
import type { Point } from "../../model/point";
import { rotateStations, stepsToward } from "../../model/rotate";
import { selectionStations } from "../../model/selection";
import LabelAnchor from "../addStation/LabelAnchor";
import { StationHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import PivotMarker from "./PivotMarker";

type RotateOptions = {
    /** IDs of the stations to rotate. Set by an inspector that starts the tool, or built up in it. */
    group: readonly string[];
    /** Changes the group, as stations are Shift-clicked into it or out of it. */
    onGroupChange: (group: readonly string[]) => void;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Rotate tool: turns a group of whole stations about a pivot cell, in steps
 * of 45 degrees. An inspector starts it with its station or group; started
 * from the sidebar, clicking a bullet or label picks its station, and
 * Shift-clicking adds stations to the group or takes them out.
 *
 * With a group, clicking a cell sets the pivot. The group's bullet farthest
 * from the pivot then turns to point toward the pointer, and the group follows,
 * drawn translucent and outlined, with the stations' transfer bars as they
 * would be (see `rotateStations`). Clicking puts it down, unless a bullet
 * would land on another station's, which the cursor shows. Putting it down,
 * like leaving the tool, goes back to Inspect with the group selected.
 */
export default function useRotateTool(
    { active, document, updateDocument, hoverPosition, modifiers }: ToolContext,
    { group, onGroupChange, onExit }: RotateOptions,
): ToolController {
    const [pivot, setPivot] = useState<Point | null>(null);

    if (!active && pivot) setPivot(null);

    const stations = document.stations.filter((s) => group.includes(s.id));
    const ids = new Set(stations.map((s) => s.id));

    const preview = () => {
        if (!pivot || !hoverPosition) return document;
        return rotateStations(document, ids, pivot, stepsToward(document, ids, pivot, hoverPosition));
    };

    const onCellClick = (point: Point, _client: { x: number; y: number }, target: Element) => {
        if (!active) return;
        if (pivot) {
            const rotated = preview();
            if (!rotated) return;
            updateDocument(() => rotated);
            onExit();
            return;
        }
        const ref = elementRefAt(target);
        const [station] = ref ? selectionStations(document, ref) : [];
        if (modifiers.shift) {
            if (station) {
                onGroupChange(group.includes(station) ? group.filter((s) => s !== station) : [...group, station]);
            }
            return;
        }
        if (stations.length === 0) {
            if (station) onGroupChange([station]);
            return;
        }
        setPivot(point);
    };

    if (!active) return {};

    if (!pivot) {
        return {
            onCellClick,
            // Until there is a group, clicks pick stations; then they set the pivot.
            pickElements: stations.length === 0 || modifiers.shift,
            cursor: stations.length > 0 && !modifiers.shift ? "crosshair" : undefined,
            // Shift-clicking changes the group both before and after there is one.
            hint: [stations.length === 0 ? STR_ROTATE_START : STR_ROTATE_PIVOT, STR_ROTATE_START_SHIFT],
            gridLayer: stations.map((s) => (
                <StationHighlight
                    key={s.id}
                    station={s}
                    showHiddenLabel
                />
            )),
        };
    }

    const rotated = preview();
    const shown = stations.map((s) => rotated?.stations.find((r) => r.id === s.id) ?? s);
    return {
        onCellClick,
        hint: [STR_ROTATE_DURING],
        cursor: hoverPosition ? (rotated ? "grabbing" : "not-allowed") : undefined,
        preview: rotated,
        hiddenStations: stations.map((s) => s.id),
        gridLayer: (
            <>
                {shown.map((s) => (
                    <g key={s.id}>
                        <LabelAnchor point={s.label.point} />
                        <StationView
                            station={s}
                            ghost={{ bullets: new Set(s.bullets.map((b) => b.id)), label: true, bars: true }}
                            showHiddenLabel
                        />
                        <StationHighlight
                            station={s}
                            showHiddenLabel
                        />
                    </g>
                ))}
                <PivotMarker point={pivot} />
            </>
        ),
    };
}
