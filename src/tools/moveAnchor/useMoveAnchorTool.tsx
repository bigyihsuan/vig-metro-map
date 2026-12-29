import StationView from "../../components/Station";
import StationAnchorMarker from "../../components/StationAnchorMarker";
import { STR_ANCHOR_START } from "../../constants/strings";
import { moveAnchorTo } from "../../model/anchor";
import type { Point, Position } from "../../model/point";
import type { ToolContext, ToolController } from "../tool";

type MoveAnchorOptions = {
    /** ID of the station whose anchor to move, set by the inspector that starts the tool. */
    station: string | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Move Anchor tool, started from a station's inspector: the anchor marker
 * follows the pointer along the station's slots, whether or not they hold a
 * bullet, with the station drawn as it would be. Clicking anchors the station
 * there (see `moveAnchorTo`) and goes back to its inspector.
 */
export default function useMoveAnchorTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { station: stationId, onExit }: MoveAnchorOptions,
): ToolController {
    const station = document.stations.find((s) => s.id === stationId);
    if (!active || !station) return {};

    const onCellClick = (_point: Point, _client: { x: number; y: number }, _target: Element, position: Position) => {
        const moved = moveAnchorTo(document, station.id, position);
        if (!moved) return;
        updateDocument((doc) => moveAnchorTo(doc, station.id, position) ?? doc);
        onExit();
    };

    const preview = hoverPosition && moveAnchorTo(document, station.id, hoverPosition);
    const shown = preview?.stations.find((s) => s.id === station.id) ?? station;

    return {
        onCellClick,
        hint: [STR_ANCHOR_START],
        cursor: hoverPosition ? (preview ? "crosshair" : "not-allowed") : undefined,
        hiddenStations: [station.id],
        gridLayer: (
            <>
                <StationView
                    station={shown}
                    showHiddenLabel
                />
                <StationAnchorMarker point={shown.anchor} />
            </>
        ),
    };
}
