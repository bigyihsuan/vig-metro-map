import { useState } from "react";
import { StationLabelView } from "../../components/Station";
import { STR_STATION_LABEL, STR_STATION_START } from "../../constants/strings";
import type { Point } from "../../model/point";
import type { StationLabel } from "../../model/station";
import type { ToolContext, ToolController } from "../tool";
import LabelAnchor from "./LabelAnchor";
import StationNameEditor from "./StationNameEditor";

/** Text of the ghost label before the station has a name. */
const PLACEHOLDER_NAME = "Station name";

/** A station's label being placed, while the pop-up for its name is open. */
type Draft = {
    label: StationLabel;
    /** Viewport position the pop-up is anchored at. */
    anchor: { x: number; y: number };
};

/**
 * Add Station tool: a ghost label follows the pointer. Clicking places the
 * station's label and opens a pop-up for its name; confirming it calls
 * `onLabelPlaced`, which goes on to adding the station's bullets.
 *
 * Escape, right-click or leaving the tool before then discards the station.
 */
export default function useAddStationTool(
    { active, hoverCell }: ToolContext,
    { onLabelPlaced }: { onLabelPlaced: (label: StationLabel) => void },
): ToolController {
    const [draft, setDraft] = useState<Draft | null>(null);

    // Leaving the tool discards the station in progress.
    if (!active && draft) setDraft(null);

    const onCellClick = (point: Point, client: { x: number; y: number }) => {
        if (!active || draft) return;
        setDraft({ label: { name: "", point }, anchor: client });
    };

    const ghost = active && !draft && hoverCell ? { name: PLACEHOLDER_NAME, point: hoverCell } : null;

    return {
        onCellClick,
        hint: active ? [draft ? STR_STATION_LABEL : STR_STATION_START] : undefined,
        popupOpen: draft !== null,
        cursor: ghost ? "crosshair" : undefined,
        gridLayer: (
            <>
                {draft && (
                    <>
                        <LabelAnchor point={draft.label.point} />
                        <StationLabelView label={draft.label} />
                    </>
                )}
                {ghost && (
                    <>
                        <LabelAnchor point={ghost.point} />
                        <StationLabelView
                            label={ghost}
                            ghost
                        />
                    </>
                )}
            </>
        ),
        overlay: (
            <StationNameEditor
                name={draft?.label.name ?? null}
                anchor={draft?.anchor ?? null}
                onChange={(name) => setDraft((d) => d && { ...d, label: { ...d.label, name } })}
                align={draft?.label.align}
                onAlignChange={(align) => setDraft((d) => d && { ...d, label: { ...d.label, align } })}
                onNext={() => {
                    if (draft) onLabelPlaced(draft.label);
                    setDraft(null);
                }}
                onCancel={() => setDraft(null)}
            />
        ),
    };
}
