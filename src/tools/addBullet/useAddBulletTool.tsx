import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import BulletView from "../../components/Bullet";
import StationView from "../../components/Station";
import { STR_STATION_BULLET } from "../../constants/strings";
import { createBullet, createBulletAppearance, type Bullet } from "../../model/bullet";
import { isCellOccupied } from "../../model/document";
import { addBullet } from "../../model/elementRef";
import type { Point } from "../../model/point";
import { canAddStationBullet, createStation, type Station, type StationLabel } from "../../model/station";
import type { ToolContext, ToolController } from "../tool";
import BulletEditor from "./BulletEditor";

/**
 * The station bullets are added to: one chosen from its inspector, or a new
 * one from the Add Station tool, which also gives its label. A new station
 * joins the document with its first bullet.
 */
export type AddBulletTarget = { station: string; label?: StationLabel };

type AddBulletOptions = {
    target: AddBulletTarget | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Add Bullet tool, started from a station's inspector or after placing a new
 * station's label: shows a ghost bullet on the hovered cell if it is empty and,
 * unless it is the station's first bullet, keeping the station a line or an L.
 * Clicking it places a bullet and opens the editor, and the bullet joins the
 * station on Add. The station's transfer bars are drawn with the placed bullet
 * while the editor is open.
 */
export default function useAddBulletTool(
    { active, document, updateDocument, hoverCell }: ToolContext,
    { target, onExit }: AddBulletOptions,
): ToolController {
    /** Bullet placed but not yet added to the document, while its editor is open. */
    const [pendingBullet, setPendingBullet] = useState<Bullet | null>(null);
    const [editorAnchor, setEditorAnchor] = useState<{ x: number; y: number } | null>(null);

    const existing = target ? document.stations.find((s) => s.id === target.station) : undefined;
    /** A new station stands in with no bullets until its first one is added. */
    const station: Station | undefined =
        !active || !target
            ? undefined
            : (existing ?? (target.label && { id: target.station, label: target.label, bullets: [] }));
    const isNew = station !== undefined && existing === undefined;

    // Leaving the tool discards the bullet in progress.
    if (!active && pendingBullet) {
        setPendingBullet(null);
        setEditorAnchor(null);
    }

    /**
     * Whether a new bullet may go in the cell: it is empty and, unless it is
     * the station's first, it keeps the station a line or an L.
     */
    const canPlace = (p: Point) =>
        station !== undefined &&
        !isCellOccupied(document, p) &&
        (station.bullets.length === 0 ||
            canAddStationBullet(
                station.bullets.map((b) => b.point),
                p,
            ));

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
        const label = station?.label;
        if (bullet && label) {
            updateDocument((doc) =>
                doc.stations.some((s) => s.id === bullet.station)
                    ? addBullet(doc, bullet)
                    : { ...doc, stations: [...doc.stations, createStation(label, [bullet], bullet.station)] },
            );
        }
        closeEditor();
    };

    const hovering = station !== undefined && !pendingBullet && hoverCell !== null;
    const ghost = hovering && canPlace(hoverCell) ? createBulletAppearance(hoverCell, "") : null;

    return {
        onCellClick,
        // Cells take no clicks while the editor is open.
        hint: station && !pendingBullet ? [STR_STATION_BULLET] : undefined,
        popupOpen: pendingBullet !== null,
        cursor: ghost ? "crosshair" : hovering ? "not-allowed" : undefined,
        gridLayer: (
            <>
                {/* A new station is not in the document yet, so it is drawn here until its first bullet is added. */}
                {isNew && !pendingBullet && <StationView station={station} />}
                {/* The station as it would be with the bullet, drawn over the station itself. */}
                {station && pendingBullet && (
                    <StationView station={{ ...station, bullets: [...station.bullets, pendingBullet] }} />
                )}
                {ghost && (
                    <BulletView
                        bullet={ghost}
                        ghost
                    />
                )}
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
                <Stack
                    spacing={2}
                    sx={{ p: 2 }}>
                    <Typography variant="body2">
                        {isNew
                            ? `Click an empty cell to place the first bullet of ${oneLine(station.label.name)}. Leaving before then discards the station.`
                            : `Click a cell to add a bullet to ${oneLine(station.label.name)}. The station's bullets must stay in a line or an L.`}
                    </Typography>
                    <Button
                        variant="contained"
                        size="small"
                        onClick={onExit}
                        sx={{ alignSelf: "flex-end" }}>
                        Done
                    </Button>
                </Stack>
            ),
        },
    };
}

/** A station name on one line; its line breaks are only for the map. */
function oneLine(name: string): string {
    return name.replace(/\s*\n\s*/g, " ");
}
