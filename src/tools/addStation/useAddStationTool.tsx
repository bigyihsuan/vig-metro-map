import TextField from "@mui/material/TextField";
import { useEffect, useState } from "react";
import BulletView from "../../components/Bullet";
import { StationLabelView } from "../../components/Station";
import { createBullet, type Bullet } from "../../model/bullet";
import { isCellOccupied } from "../../model/document";
import type { Point } from "../../model/point";
import { createStation, isValidStationName } from "../../model/station";
import BulletEditor from "../addBullet/BulletEditor";
import type { ToolContext, ToolController } from "../tool";
import LabelAnchor from "./LabelAnchor";

/** A station being built, before it joins the document. */
type Draft = {
    /** The station's first bullet, already placed on its cell. */
    bullet: Bullet;
    name: string;
    /**
     * `edit`: the pop-up for the name and first bullet is open, anchored at `anchor`.
     * `label`: the pop-up is done, and the next click places the label.
     */
    phase: "edit" | "label";
    anchor: { x: number; y: number };
};

/**
 * Add Station tool: shows a ghost bullet on the hovered empty cell. Clicking
 * places the station's first bullet and opens a pop-up for its name and the
 * bullet; then a ghost label follows the pointer, and clicking places the
 * label and adds the station to the document.
 *
 * Escape, right-click or leaving the tool at any step discards the station.
 */
export default function useAddStationTool({ active, document, updateDocument, hoverCell }: ToolContext): ToolController {
    const [draft, setDraft] = useState<Draft | null>(null);

    // Leaving the tool discards the station in progress.
    if (!active && draft) setDraft(null);

    // While placing the label there is no pop-up to catch Escape, so listen for it here.
    const placingLabel = draft?.phase === "label";
    useEffect(() => {
        if (!placingLabel) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape") setDraft(null);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [placingLabel]);

    const onCellClick = (point: Point, client: { x: number; y: number }) => {
        if (!active) return;
        if (!draft) {
            if (isCellOccupied(document, point)) return;
            setDraft({ bullet: createBullet(point, ""), name: "", phase: "edit", anchor: client });
        } else if (draft.phase === "label") {
            const station = createStation({ name: draft.name, point }, [draft.bullet]);
            updateDocument((doc) => ({ ...doc, stations: [...doc.stations, station] }));
            setDraft(null);
        }
    };

    const ghostBullet =
        active && !draft && hoverCell && !isCellOccupied(document, hoverCell) ? createBullet(hoverCell, "") : null;
    const ghostLabel = placingLabel && hoverCell ? { name: draft.name, point: hoverCell } : null;

    return {
        onCellClick,
        cursor: ghostBullet || ghostLabel ? "crosshair" : undefined,
        gridLayer: (
            <>
                {draft && <BulletView bullet={draft.bullet} />}
                {ghostBullet && <BulletView bullet={ghostBullet} ghost />}
                {ghostLabel && (
                    <>
                        <LabelAnchor point={ghostLabel.point} />
                        <StationLabelView label={ghostLabel} ghost />
                    </>
                )}
            </>
        ),
        overlay: (
            <BulletEditor
                bullet={draft?.phase === "edit" ? draft.bullet : null}
                anchor={draft?.anchor ?? null}
                onChange={(bullet) => setDraft((d) => d && { ...d, bullet })}
                onAdd={() => setDraft((d) => d && { ...d, phase: "label" })}
                onCancel={() => setDraft(null)}
                addLabel="Next"
                addDisabled={!isValidStationName(draft?.name ?? "")}
                autoFocusSymbol={false}
            >
                <TextField
                    label="Station name"
                    size="small"
                    autoFocus
                    multiline
                    value={draft?.name ?? ""}
                    helperText="Shift+Enter for a new line"
                    onChange={(e) => {
                        const name = e.target.value;
                        setDraft((d) => d && { ...d, name });
                    }}
                />
            </BulletEditor>
        ),
    };
}
