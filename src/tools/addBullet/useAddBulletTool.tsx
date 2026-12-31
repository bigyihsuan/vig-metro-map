import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { useState } from "react";
import BulletView from "../../components/Bullet";
import StationView from "../../components/Station";
import StationAnchorMarker from "../../components/StationAnchorMarker";
import { STR_STATION_BULLET } from "../../constants/strings";
import { createBullet, createBulletAppearance, type Bullet } from "../../model/bullet";
import { isOccupied } from "../../model/document";
import { addBullet } from "../../model/elementRef";
import { splitLines } from "../../model/line";
import { cellAt, type Point, type Position } from "../../model/point";
import {
    canAddStationBullet,
    createStation,
    nearestSlot,
    slotPosition,
    type Station,
    type StationLabel,
} from "../../model/station";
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
 * station's label: shows a ghost bullet in the station's slot nearest the pointer,
 * if it is empty and keeps the station a line or an L. A new station's first
 * bullet goes in the hovered cell instead, and anchors the station there.
 * Clicking places a bullet and opens the editor, and the bullet joins the
 * station on Add. The station's transfer bars are drawn with the placed bullet
 * while the editor is open.
 */
export default function useAddBulletTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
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
            : (existing ??
              // Its anchor is set by its first bullet.
              (target.label && { id: target.station, label: target.label, anchor: { x: 0, y: 0 }, bullets: [] }));
    const isNew = station !== undefined && existing === undefined;

    // Leaving the tool discards the bullet in progress.
    if (!active && pendingBullet) {
        setPendingBullet(null);
        setEditorAnchor(null);
    }

    /**
     * The slot a new bullet would take with the pointer at `target`, or null if
     * it may not go there.
     */
    const slotFor = (target: Position): Point | null => {
        if (!station) return null;
        if (station.bullets.length === 0) {
            const cell = cellAt(target);
            return isOccupied(document, cell) ? null : cell;
        }
        return nearestSlot({ slot: station.anchor, position: station.anchor }, target, (slot) => {
            if (station.bullets.some((b) => b.point.x === slot.x && b.point.y === slot.y)) return null;
            if (!canAddStationBullet(station, slot)) return null;
            const position = slotPosition(withBullet<{ point: Point }>(station, { point: slot }), slot);
            return isOccupied(document, position, station.id) ? null : position;
        });
    };

    const onCellClick = (_point: Point, client: { x: number; y: number }, _target: Element, position: Position) => {
        if (!station || pendingBullet) return;
        const slot = slotFor(position);
        if (!slot) return;
        setPendingBullet(createBullet(station.id, slot, ""));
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
            updateDocument((doc) => {
                const added = doc.stations.some((s) => s.id === bullet.station)
                    ? addBullet(doc, bullet)
                    : { ...doc, stations: [...doc.stations, createStation(label, [bullet], bullet.station)] };
                // A line the bullet was placed on now stops at it.
                return splitLines(added, new Set([bullet.station]));
            });
        }
        closeEditor();
    };

    const hovering = station !== undefined && !pendingBullet && hoverPosition !== null;
    const ghostSlot = hovering ? slotFor(hoverPosition) : null;
    const ghost = ghostSlot && createBulletAppearance(ghostSlot, "");
    /** The station with the bullet being edited. */
    const pendingStation = station && pendingBullet ? withBullet(station, pendingBullet) : null;

    /** The station whose anchor to mark, once it has one. */
    const anchored = pendingStation ?? (isNew ? undefined : station);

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
                {pendingStation && <StationView station={pendingStation} />}
                {anchored && <StationAnchorMarker point={anchored.anchor} />}
                {station && ghost && (
                    <BulletView
                        bullet={ghost}
                        position={slotPosition(withBullet<{ point: Point }>(station, ghost), ghost.point)}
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
            id: `addBullet:${station.id}`,
            title: "Add Bullet",
            onClose: onExit,
            content: (
                <Stack
                    spacing={2}
                    sx={{ p: 2 }}
                >
                    <Typography variant="body2">
                        {isNew
                            ? `Click an empty cell to place the first bullet of ${oneLine(station.label.name)}, which anchors it to the grid. Leaving before then discards the station.`
                            : `Click next to the station to add a bullet to ${oneLine(station.label.name)}. The station's bullets must stay in a line or an L.`}
                    </Typography>
                    <Button
                        variant="contained"
                        size="small"
                        onClick={onExit}
                        sx={{ alignSelf: "flex-end" }}
                    >
                        Done
                    </Button>
                </Stack>
            ),
        },
    };
}

/** A station with a bullet added. A station's first bullet anchors it. */
function withBullet<B extends { point: Point }>(station: Omit<Station, "bullets"> & { bullets: B[] }, bullet: B) {
    const anchor = station.bullets.length === 0 ? bullet.point : station.anchor;
    return { ...station, anchor, bullets: [...station.bullets, bullet] };
}

/** A station name on one line; its line breaks are only for the map. */
function oneLine(name: string): string {
    return name.replace(/\s*\n\s*/g, " ");
}
