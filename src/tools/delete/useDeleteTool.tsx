import { useState } from "react";
import DeleteStationDialog from "../../components/DeleteStationDialog";
import { STR_DELETE_BLOCKED, STR_DELETE_START } from "../../constants/strings";
import { deleteBullet, deleteLine, deleteStation } from "../../model/document";
import { elementRefAt, getBullet, getBulletStation } from "../../model/elementRef";
import { bulletAt } from "../../model/line";
import type { Point, Position } from "../../model/point";
import { bigBulletAt, deleteBigBullet } from "../../model/service";
import { deleteTransfer } from "../../model/transfer";
import type { ToolContext, ToolController } from "../tool";

/**
 * Delete tool: clicking a bullet, a line, a transfer or a service's big bullet deletes it, and clicking a station
 * label deletes the station, once the user confirms it in a pop-up. A
 * station's only bullet stands for the station, so clicking it asks the same.
 * A bullet its station cannot do without (see `deleteBullet`) stays, which the
 * cursor and the hint show. The tool stays active for the next deletion.
 */
export default function useDeleteTool({
    active,
    document,
    updateDocument,
    hoverPosition,
}: ToolContext): ToolController {
    /** The station the pop-up asks about. Kept while the pop-up closes, so it can animate. */
    const [asking, setAsking] = useState<{ station: string; open: boolean } | null>(null);

    if (!active && asking) setAsking(null);
    if (!active) return {};

    const askAbout = (station: string) => setAsking({ station, open: true });

    const onCellClick = (_point: Point, _client: { x: number; y: number }, target: Element, position: Position) => {
        const ref = elementRefAt(target);
        // Big bullets are drawn over lines and under stations, and clicks go through them to the lines.
        const bigBullet = !ref || ref.kind === "line" ? bigBulletAt(document, position) : undefined;
        if (bigBullet) {
            updateDocument((doc) => deleteBigBullet(doc, bigBullet));
            return;
        }
        if (!ref) return;
        switch (ref.kind) {
            case "stationLabel":
                askAbout(ref.station);
                return;
            case "line":
                updateDocument((doc) => deleteLine(doc, ref.id));
                return;
            case "transfer":
                updateDocument((doc) => deleteTransfer(doc, ref.id));
                return;
            case "bullet": {
                const bullet = getBullet(document, ref);
                const station = bullet && getBulletStation(document, bullet);
                if (station?.bullets.length === 1) askAbout(station.id);
                else updateDocument((doc) => deleteBullet(doc, ref.id) ?? doc);
            }
        }
    };

    const station = asking && document.stations.find((s) => s.id === asking.station);
    const overlay = station && (
        <DeleteStationDialog
            open={asking.open}
            document={document}
            station={station}
            onDelete={() => {
                updateDocument((doc) => deleteStation(doc, station.id));
                setAsking(null);
            }}
            onCancel={() => setAsking({ ...asking, open: false })}
        />
    );
    if (station && asking.open) return { popupOpen: true, overlay };

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    const owner = hovered && getBulletStation(document, hovered);
    const blocked = hovered !== undefined && owner?.bullets.length !== 1 && deleteBullet(document, hovered.id) === null;
    const overBigBullet = hoverPosition !== null && bigBulletAt(document, hoverPosition) !== undefined;
    return {
        onCellClick,
        pickElements: !blocked,
        cursor: blocked ? "not-allowed" : overBigBullet ? "pointer" : undefined,
        hint: [blocked ? STR_DELETE_BLOCKED : STR_DELETE_START],
        overlay,
    };
}
