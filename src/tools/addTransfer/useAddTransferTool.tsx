import { useState } from "react";
import { TransferView } from "../../components/Transfer";
import {
    STR_DOTTED_END,
    STR_DOTTED_FLIP,
    STR_DOTTED_START,
    STR_DOTTED_VIA,
    STR_FLIP,
    STR_TRANSFER_BRANCH,
    STR_TRANSFER_END,
    STR_TRANSFER_START,
    STR_TRANSFER_VIA,
} from "../../constants/strings";
import { getTransfer } from "../../model/elementRef";
import { bulletAt, bulletPosition } from "../../model/line";
import { cellAt, type Point, type Position } from "../../model/point";
import {
    addBranch,
    addTransfer,
    bendThrough,
    createDottedTransfer,
    createTransfer,
    defaultBend,
    defaultTrunk,
    flipTrunk,
    traceTransfer,
    transferAt,
    transferPositions,
    trunkThrough,
    type DottedTransfer,
    type ThinTransfer,
    type TransferPath,
    type TransferTrunk,
} from "../../model/transfer";
import { BulletHighlight, TransferHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import useFlipKey from "../useFlipKey";

/** What was clicked first: a bullet, to join to another one or to a transfer, or a transfer, to join a bullet to. */
type Start = { kind: "bullet" | "transfer"; id: string };

type AddTransferOptions = {
    /** Kind of transfer to add. */
    kind: (ThinTransfer | DottedTransfer)["kind"];
    /**
     * ID of the transfer to add a branch to, when its inspector starts the tool.
     * Adding it then leaves the tool. Null starts with nothing picked.
     */
    branchOf: string | null;
    /** Leaves the tool, back to Inspect. */
    onExit: () => void;
};

/**
 * Add Transfer tool: clicking a bullet starts a thin transfer there, drawn
 * translucent out to the pointer, and clicking a bullet of another station adds
 * it. It is straight or an L (see `defaultTrunk`), unless an empty cell is clicked in between: then its
 * trunk runs through that cell, to go around what is in the way (see `trunkThrough`).
 * The flip key turns it the other way. Clicking a transfer instead of either bullet
 * joins the other bullet to it as a branch. The tool stays active for the next
 * transfer, unless a transfer's inspector started it.
 *
 * A dotted transfer is added in the same way, but is an arc, which the cell clicked in between and the flip
 * key bend instead (see `defaultBend` and `bendThrough`), and has no branches.
 */
export default function useAddTransferTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { kind, branchOf, onExit }: AddTransferOptions,
): ToolController {
    const [picked, setPicked] = useState<Start | null>(null);
    /** The cell the transfer in progress is to run through, if one was clicked. */
    const [via, setVia] = useState<Point | null>(null);
    /** Whether the transfer in progress turns the other way than it would by itself. */
    const [flipped, setFlipped] = useState(false);

    const reset = () => {
        setPicked(null);
        setVia(null);
        setFlipped(false);
    };
    // A transfer may have been picked for a branch before the kind was changed.
    const stale = !active || (kind === "dotted" && picked?.kind === "transfer");
    if (stale && (picked || via || flipped)) reset();

    const start: Start | null = picked ?? (branchOf === null ? null : { kind: "transfer", id: branchOf });
    useFlipKey(active && start?.kind === "bullet", () => setFlipped((f) => !f));

    if (!active) return {};

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    /** The transfer at a position that may get a branch, unless a bullet covers it. */
    const uncoveredTransferAt = (position: Position) => {
        if (kind !== "thin" || bulletAt(document, position)) return undefined;
        const at = transferAt(document, position);
        return at?.kind === "thin" ? at : undefined;
    };

    if (!start) {
        return {
            onCellClick: (_point, _client, _target, position) => {
                const bullet = bulletAt(document, position);
                const existing = uncoveredTransferAt(position);
                if (bullet) setPicked({ kind: "bullet", id: bullet.id });
                else if (existing) setPicked({ kind: "transfer", id: existing.id });
            },
            hint: [kind === "thin" ? STR_TRANSFER_START : STR_DOTTED_START],
            cursor: hovered || (hoverPosition && uncoveredTransferAt(hoverPosition)) ? "pointer" : undefined,
        };
    }

    const existing = getTransfer(document, start);
    /** The transfer that was clicked first, if one was. */
    const transfer = existing?.kind === "thin" ? existing : undefined;
    const startPosition = start.kind === "bullet" ? bulletPosition(document, start.id) : null;

    /** The trunk with the next bullet at this position; `id` is the bullet's, if there is one. */
    const trunkTo = (to: Position, id?: string): TransferTrunk => {
        if (transfer) return transfer.trunk;
        if (startPosition && via) return trunkThrough(startPosition, via, flipped);
        const trunk = defaultTrunk(document, start.id, to, id);
        return flipped ? flipTrunk(trunk) : trunk;
    };

    /** The bend with the next bullet at this position; `id` is the bullet's, if there is one. */
    const bendTo = (to: Position, id?: string): number => {
        const bend =
            startPosition && via ? bendThrough(startPosition, to, via) : defaultBend(document, start.id, to, id);
        // Adding 0 turns -0 into 0.
        return flipped ? -bend + 0 : bend;
    };

    /** The change that joins the bullet with this ID, or null if it cannot be joined. */
    const joining = (id: string) => {
        const to = bulletPosition(document, id);
        if (!to) return null;
        const added =
            kind === "thin"
                ? createTransfer(start.id, id, trunkTo(to, id))
                : createDottedTransfer(start.id, id, bendTo(to, id));
        const join = (doc: typeof document) =>
            start.kind === "transfer" ? addBranch(doc, start.id, id) : addTransfer(doc, added);
        return join(document) === document ? null : join;
    };

    /** The transfer at a position that the starting bullet can be joined to as a branch, if any. */
    const branchTargetAt = (position: Position) => {
        const target = start.kind === "bullet" ? uncoveredTransferAt(position) : undefined;
        return target && addBranch(document, target.id, start.id) !== document ? target : undefined;
    };

    const onCellClick = (point: Point, _client: { x: number; y: number }, _target: Element, position: Position) => {
        const bullet = bulletAt(document, position);
        const target = branchTargetAt(position);
        if (target) {
            updateDocument((doc) => addBranch(doc, target.id, start.id));
            reset();
            return;
        }
        if (!bullet) {
            if (start.kind !== "bullet") return;
            setVia(point);
            setFlipped(false);
            return;
        }
        const join = joining(bullet.id);
        if (!join) return;
        updateDocument(join);
        reset();
        // Started from an inspector, adding the branch goes back to it.
        if (branchOf !== null) onExit();
    };

    const branchTarget = hoverPosition ? branchTargetAt(hoverPosition) : undefined;
    const joined = hovered && joining(hovered.id) ? hovered : undefined;
    const end = joined ? bulletPosition(document, joined.id) : hoverPosition && cellAt(hoverPosition);
    const from = transfer ? transferPositions(document, transfer) : startPosition && [startPosition];
    /** The transfer as it would be with the pointer here. */
    const ghostPath = (): TransferPath | null => {
        if (branchTarget && startPosition) {
            const joinedTo = transferPositions(document, branchTarget);
            return (
                joinedTo && {
                    kind: "thin",
                    strokes: traceTransfer([...joinedTo, startPosition], branchTarget.trunk),
                }
            );
        }
        if (!from || !end) return null;
        if (kind === "dotted") return { kind, from: from[0], to: end, bend: bendTo(end, joined?.id) };
        return { kind, strokes: traceTransfer([...from, end], trunkTo(end, joined?.id)) };
    };
    const ghost = ghostPath();
    /** The transfer that gets the branch, whichever was clicked first. */
    const branching = transfer ?? branchTarget;
    const newHint =
        kind === "thin"
            ? [STR_TRANSFER_END, STR_TRANSFER_VIA, STR_FLIP]
            : [STR_DOTTED_END, STR_DOTTED_VIA, STR_DOTTED_FLIP];
    return {
        onCellClick,
        hint: transfer ? [STR_TRANSFER_BRANCH] : newHint,
        cursor: joined || branchTarget ? "pointer" : hovered ? "not-allowed" : "crosshair",
        gridLayer: (
            <>
                {ghost && (
                    <TransferView
                        path={ghost}
                        ghost
                    />
                )}
                {branching && (
                    <TransferHighlight
                        document={document}
                        transfer={branching}
                    />
                )}
                {startPosition && <BulletHighlight position={startPosition} />}
                {joined && end && <BulletHighlight position={end} />}
            </>
        ),
    };
}
