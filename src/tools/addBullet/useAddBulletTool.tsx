import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import BulletView from "../../components/Bullet";
import StationView from "../../components/Station";
import { createBullet, createBulletAppearance, type Bullet } from "../../model/bullet";
import { isCellOccupied } from "../../model/document";
import { addBullet } from "../../model/elementRef";
import type { Point } from "../../model/point";
import { canAddStationBullet } from "../../model/station";
import type { ToolContext, ToolController } from "../tool";
import BulletEditor from "./BulletEditor";

type AddBulletOptions = {
    /** ID of the station the bullets are added to, chosen from its inspector. */
    station: string | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Add Bullet tool, started from a station's inspector: shows a ghost bullet on
 * the hovered cell if it is next to one of the station's bullets and a bullet
 * there keeps the station a line or an L.
 * Clicking it places a bullet and opens the editor, and the bullet joins the
 * station on Add. The station's transfer bars are drawn with the placed bullet
 * while the editor is open.
 */
export default function useAddBulletTool(
    { active, document, updateDocument, hoverCell }: ToolContext,
    { station: stationId, onExit }: AddBulletOptions,
): ToolController {
    /** Bullet placed but not yet added to the document, while its editor is open. */
    const [pendingBullet, setPendingBullet] = useState<Bullet | null>(null);
    const [editorAnchor, setEditorAnchor] = useState<{ x: number; y: number } | null>(null);

    const station = active ? document.stations.find((s) => s.id === stationId) : undefined;

    // Leaving the tool discards the bullet in progress.
    if (!active && pendingBullet) {
        setPendingBullet(null);
        setEditorAnchor(null);
    }

    /**
     * Whether a new bullet may go in the cell: it is empty, next to one of the
     * station's bullets, and keeps the station a line or an L.
     */
    const canPlace = (p: Point) =>
        station !== undefined &&
        !isCellOccupied(document, p) &&
        canAddStationBullet(
            station.bullets.map((b) => b.point),
            p,
        );

    const onCellClick = (point: Point, client: { x: number; y: number }) => {
        if (!station || pendingBullet || !canPlace(point)) return;
        setPendingBullet(createBullet(station.id, point, ""));
        setEditorAnchor(client);
    };

    const closeEditor = () => {
        setPendingBullet(null);
        setEditorAnchor(null);
    };

    const commitPendingBullet = () => {
        const bullet = pendingBullet;
        if (bullet) updateDocument((doc) => addBullet(doc, bullet));
        closeEditor();
    };

    const hovering = station !== undefined && !pendingBullet && hoverCell !== null;
    const ghost = hovering && canPlace(hoverCell) ? createBulletAppearance(hoverCell, "") : null;

    return {
        onCellClick,
        cursor: ghost ? "crosshair" : hovering ? "not-allowed" : undefined,
        gridLayer: (
            <>
                {/* The station as it would be with the bullet, drawn over the station itself. */}
                {station && pendingBullet && (
                    <StationView station={{ ...station, bullets: [...station.bullets, pendingBullet] }} />
                )}
                {ghost && <BulletView bullet={ghost} ghost />}
            </>
        ),
        overlay: (
            <BulletEditor
                bullet={pendingBullet}
                anchor={editorAnchor}
                onChange={setPendingBullet}
                onAdd={commitPendingBullet}
                onCancel={closeEditor}
            />
        ),
        sidebarPanel: station && {
            title: "Add Bullet",
            onClose: onExit,
            content: (
                <Stack spacing={2} sx={{ p: 2 }}>
                    <Typography variant="body2">
                        Click a cell to add a bullet to {station.label.name.replace(/\s*\n\s*/g, " ")}. The
                        new bullet must be next to one of the station's bullets, and they must stay in a line or an L.
                    </Typography>
                    <Button variant="contained" size="small" onClick={onExit} sx={{ alignSelf: "flex-end" }}>
                        Done
                    </Button>
                </Stack>
            ),
        },
    };
}
