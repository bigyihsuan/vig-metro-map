import { useState } from "react";
import { LineStroke } from "../../components/Line";
import { STR_LINE_COLOR, STR_LINE_END, STR_LINE_START } from "../../constants/strings";
import { getBullet } from "../../model/elementRef";
import { addLine, bulletAt, bulletPosition, canConnect, createLine, type Line } from "../../model/line";
import type { Point, Position } from "../../model/point";
import { BulletHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import LineEditor from "./LineEditor";

/**
 * Add Line tool: clicking a bullet starts a line there, drawn translucent out
 * to the pointer, and clicking a second bullet with the same symbol draws the
 * line there and opens the editor for its color. The line joins the document on
 * Add, divided at bullets of the same symbol on its way; either way the tool then starts over for the next line. Over a bullet the
 * line may not go to, the cursor shows that it cannot. Leaving the tool
 * discards the line in progress.
 */
export default function useAddLineTool({
    active,
    document,
    updateDocument,
    hoverPosition,
}: ToolContext): ToolController {
    /** ID of the bullet the line in progress starts at. */
    const [startId, setStartId] = useState<string | null>(null);
    /** Line between its two bullets but not yet added to the document, while its editor is open. */
    const [pendingLine, setPendingLine] = useState<Line | null>(null);
    const [editorAnchor, setEditorAnchor] = useState<{ x: number; y: number } | null>(null);

    /** Drops the line in progress, ready for a new one. */
    const reset = () => {
        setStartId(null);
        setPendingLine(null);
        setEditorAnchor(null);
    };

    if (!active && startId) reset();
    if (!active) return {};

    const start = startId ? getBullet(document, { kind: "bullet", id: startId }) : undefined;

    const onCellClick = (_point: Point, client: { x: number; y: number }, _target: Element, position: Position) => {
        if (pendingLine) return;
        const bullet = bulletAt(document, position);
        if (!bullet) return;
        if (!start) {
            setStartId(bullet.id);
            return;
        }
        if (!canConnect(document, start, bullet)) return;
        setPendingLine(createLine(start, bullet));
        setEditorAnchor(client);
    };

    const commitPendingLine = () => {
        if (pendingLine) updateDocument((doc) => addLine(doc, pendingLine));
        reset();
    };

    // Always rendered, so the pop-up can animate closed.
    const overlay = (
        <LineEditor
            line={pendingLine}
            anchor={editorAnchor}
            onChange={setPendingLine}
            onAdd={commitPendingLine}
            onCancel={reset}
        />
    );

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    const from = start && bulletPosition(document, start.id);
    if (!start || !from) {
        return { onCellClick, hint: [STR_LINE_START], cursor: hovered ? "pointer" : undefined, overlay };
    }

    if (pendingLine) {
        const to = bulletPosition(document, pendingLine.to);
        return {
            // Cells take no clicks while the editor is open.
            hint: [STR_LINE_COLOR],
            popupOpen: true,
            // The line as it would be added, beneath the stations.
            preview: addLine(document, pendingLine),
            gridLayer: (
                <>
                    <BulletHighlight position={from} />
                    {to && <BulletHighlight position={to} />}
                </>
            ),
            overlay,
        };
    }

    const end = hovered && canConnect(document, start, hovered) ? bulletPosition(document, hovered.id) : null;
    /** The line's loose end: on the bullet it would go to, else at the pointer. */
    const to = end ?? hoverPosition;
    return {
        onCellClick,
        hint: [STR_LINE_END],
        cursor: end ? "pointer" : hovered ? "not-allowed" : "crosshair",
        gridLayer: (
            <>
                {to && (
                    <LineStroke
                        ends={{ from, to }}
                        color={start.color}
                        ghost
                    />
                )}
                <BulletHighlight position={from} />
                {end && <BulletHighlight position={end} />}
            </>
        ),
        overlay,
    };
}
