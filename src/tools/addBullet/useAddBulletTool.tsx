import { useState } from "react";
import BulletView from "../../components/Bullet";
import { createBullet, createBulletAppearance, type Bullet } from "../../model/bullet";
import { isCellOccupied } from "../../model/document";
import type { Point } from "../../model/point";
import type { ToolContext, ToolController } from "../tool";
import BulletEditor from "./BulletEditor";

/**
 * Add Bullet tool: shows a ghost bullet on the hovered empty cell; clicking it
 * places a bullet and opens the editor, and the bullet joins the document on Add.
 */
export default function useAddBulletTool({ active, document, updateDocument, hoverCell }: ToolContext): ToolController {
    /** Bullet placed but not yet added to the document, while its editor is open. */
    const [pendingBullet, setPendingBullet] = useState<Bullet | null>(null);
    const [editorAnchor, setEditorAnchor] = useState<{ x: number; y: number } | null>(null);

    const isOccupied = (p: Point) => isCellOccupied(document, p);

    const onCellClick = (point: Point, client: { x: number; y: number }) => {
        if (!active || pendingBullet || isOccupied(point)) return;
        setPendingBullet(createBullet(point, ""));
        setEditorAnchor(client);
    };

    const closeEditor = () => {
        setPendingBullet(null);
        setEditorAnchor(null);
    };

    const commitPendingBullet = () => {
        const bullet = pendingBullet;
        if (bullet) {
            updateDocument((doc) => ({ ...doc, bullets: [...doc.bullets, bullet] }));
        }
        closeEditor();
    };

    const ghost = active && !pendingBullet && hoverCell && !isOccupied(hoverCell) ? createBulletAppearance(hoverCell, "") : null;

    return {
        onCellClick,
        cursor: ghost ? "crosshair" : undefined,
        gridLayer: (
            <>
                {pendingBullet && <BulletView bullet={pendingBullet} />}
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
    };
}
