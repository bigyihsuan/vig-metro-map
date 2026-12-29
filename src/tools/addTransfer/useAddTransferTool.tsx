import { useState } from "react";
import { TransferView } from "../../components/Transfer";
import {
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
    createTransfer,
    defaultTrunk,
    flipTrunk,
    traceTransfer,
    transferAt,
    transferPositions,
    trunkThrough,
    type TransferTrunk,
} from "../../model/transfer";
import { BulletHighlight, TransferHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import useFlipKey from "../useFlipKey";

/** What was clicked first: a bullet, to join to another one or to a transfer, or a transfer, to join a bullet to. */
type Start = { kind: "bullet" | "transfer"; id: string };

type AddTransferOptions = {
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
 */
export default function useAddTransferTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { branchOf, onExit }: AddTransferOptions,
): ToolController {
    const [picked, setPicked] = useState<Start | null>(null);
    /** The cell the trunk of the transfer in progress is to run through, if one was clicked. */
    const [via, setVia] = useState<Point | null>(null);
    /** Whether the transfer in progress turns the other way than it would by itself. */
    const [flipped, setFlipped] = useState(false);

    const reset = () => {
        setPicked(null);
        setVia(null);
        setFlipped(false);
    };
    if (!active && (picked || via || flipped)) reset();

    const start: Start | null = picked ?? (branchOf === null ? null : { kind: "transfer", id: branchOf });
    useFlipKey(active && start?.kind === "bullet", setFlipped);

    if (!active) return {};

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    /** The transfer at a position, unless a bullet covers it. */
    const uncoveredTransferAt = (position: Position) =>
        bulletAt(document, position) ? undefined : transferAt(document, position);

    if (!start) {
        return {
            onCellClick: (_point, _client, _target, position) => {
                const bullet = bulletAt(document, position);
                const existing = uncoveredTransferAt(position);
                if (bullet) setPicked({ kind: "bullet", id: bullet.id });
                else if (existing) setPicked({ kind: "transfer", id: existing.id });
            },
            hint: [STR_TRANSFER_START],
            cursor: hovered || (hoverPosition && uncoveredTransferAt(hoverPosition)) ? "pointer" : undefined,
        };
    }

    const transfer = getTransfer(document, start);
    const startPosition = start.kind === "bullet" ? bulletPosition(document, start.id) : null;

    /** The trunk with the next bullet at this position; `id` is the bullet's, if there is one. */
    const trunkTo = (to: Position, id?: string): TransferTrunk => {
        if (transfer) return transfer.trunk;
        if (startPosition && via) return trunkThrough(startPosition, via, flipped);
        const trunk = defaultTrunk(document, start.id, to, id);
        return flipped ? flipTrunk(trunk) : trunk;
    };

    /** The change that joins the bullet with this ID, or null if it cannot be joined. */
    const joining = (id: string) => {
        const to = bulletPosition(document, id);
        if (!to) return null;
        const added = createTransfer(start.id, id, trunkTo(to, id));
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
    const ghostPath = () => {
        if (branchTarget && startPosition) {
            const joinedTo = transferPositions(document, branchTarget);
            return joinedTo && traceTransfer([...joinedTo, startPosition], branchTarget.trunk);
        }
        return from && end && traceTransfer([...from, end], trunkTo(end, joined?.id));
    };
    const ghost = ghostPath();
    /** The transfer that gets the branch, whichever was clicked first. */
    const branching = transfer ?? branchTarget;
    return {
        onCellClick,
        hint: transfer ? [STR_TRANSFER_BRANCH] : [STR_TRANSFER_END, STR_TRANSFER_VIA, STR_FLIP],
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
