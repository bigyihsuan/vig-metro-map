import { useEffect, useState } from "react";
import { LineGhost } from "../../components/Line";
import { STR_SERVICE_END, STR_SERVICE_FLIP, STR_SERVICE_START } from "../../constants/strings";
import { bulletAt, bulletPosition, linePaths, snapToBullet, turn45Start, turnStart } from "../../model/line";
import { otherLeg, STRAIGHT, traceLine, type LineShape } from "../../model/linePath";
import { otherAxis, type Point, type Position } from "../../model/point";
import {
    canChangeSymbol,
    deleteService,
    drawServiceLine,
    editService,
    getService,
    serviceBullets,
    type Service,
} from "../../model/service";
import { BulletHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import DeleteServiceDialog from "./DeleteServiceDialog";
import ServiceEditor from "./ServiceEditor";

type ServiceOptions = {
    /** Symbol of the service to edit and draw. */
    symbol: string | null;
    /** Called when the user changes the service's symbol, which is what identifies it. */
    onSymbolChange: (symbol: string) => void;
    /** Starts the Add Big Bullet tool for the service. */
    onAddBigBullet: () => void;
    /** Leaves the tool. */
    onExit: () => void;
};

/** Key that flips the turn being drawn. */
const FLIP_KEY = "f";

/** Whether a key pressed with this element focused types into it. */
function isTextField(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && target.closest("input, textarea, [contenteditable]") !== null;
}

/**
 * Service tool, for the service clicked in the sidebar: shows a dialog over the
 * sidebar for its properties, and draws its lines on the map meanwhile.
 * Clicking a bullet starts a line there, drawn translucent out to the pointer;
 * clicking a second one adds the line in the service's color and line style, gives them and
 * every bullet on its way the service's symbol, dividing it there, and starts over for the next line.
 * The dialog has a choice of straight lines, 90-degree turns or 45-degree turns. A straight line snaps to
 * the nearest multiple of 45 degrees, and only joins bullets at one (see `snapToBullet`). A turn starts across
 * its station's row of bullets (see `turnStart` and `turn45Start`), until the flip key turns it the other way.
 * The dialog also starts the Add Big Bullet tool for the service.
 * The dialog's Delete button deletes the service, once the user confirms it in a pop-up.
 */
export default function useServiceTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { symbol, onSymbolChange, onAddBigBullet, onExit }: ServiceOptions,
): ToolController {
    /** ID of the bullet the line in progress starts at. */
    const [startId, setStartId] = useState<string | null>(null);

    /** Whether the pop-up that confirms deleting the service is open. */
    const [deleting, setDeleting] = useState(false);

    /** Kind of line to draw. Kept from one line, and one service, to the next. */
    const [lineKind, setLineKind] = useState<LineShape["kind"]>("straight");
    /** Whether the turn in progress starts the other way than it would by itself. */
    const [flipped, setFlipped] = useState(false);

    if (!active && startId) setStartId(null);
    if (!startId && flipped) setFlipped(false);
    if (!active && deleting) setDeleting(false);

    const canFlip = active && startId !== null && lineKind !== "straight" && !deleting;
    useEffect(() => {
        if (!canFlip) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== FLIP_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (!isTextField(e.target)) setFlipped((f) => !f);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [canFlip]);

    const service = symbol === null ? undefined : getService(document, symbol);
    if (!active || !service) return {};

    /** The shape of a line from the starting bullet to the one with this ID, or to the pointer if there is none yet. */
    const shapeTo = (id?: string): LineShape => {
        if (startId === null || lineKind === "straight") return STRAIGHT;
        if (lineKind === "turn45") {
            const to = id === undefined ? hoverPosition : bulletPosition(document, id);
            const leg = to ? turn45Start(document, startId, to, id) : "straight";
            return { kind: "turn45", first: flipped ? otherLeg(leg) : leg };
        }
        const first = turnStart(document, startId, id);
        return { kind: "turn", first: flipped ? otherAxis(first) : first };
    };
    /** The document with the line drawn to the bullet with this ID, or null if it cannot be. */
    const drawnTo = (id: string) => {
        const drawn = startId === null ? document : drawServiceLine(document, service, startId, id, shapeTo(id));
        return drawn === document ? null : drawn;
    };

    const from = startId === null ? null : bulletPosition(document, startId);
    /** The bullet that the pointer at this position picks, and where the line being drawn to it ends. */
    const aim = (pointer: Position) =>
        from && lineKind === "straight"
            ? snapToBullet(document, from, pointer)
            : { position: pointer, bullet: bulletAt(document, pointer) };

    const onCellClick = (_point: Point, _client: { x: number; y: number }, _target: Element, position: Position) => {
        const { bullet } = aim(position);
        if (!bullet) return;
        if (!startId) {
            setStartId(bullet.id);
            return;
        }
        if (!drawnTo(bullet.id)) return;
        const shape = shapeTo(bullet.id);
        updateDocument((doc) => drawServiceLine(doc, service, startId, bullet.id, shape));
        setStartId(null);
    };

    const onChange = (next: Service) => {
        updateDocument((doc) => editService(doc, service.symbol, next));
        if (next.symbol !== service.symbol) onSymbolChange(next.symbol);
    };

    const sidebarPanel = {
        title: "Service",
        onClose: onExit,
        content: (
            <ServiceEditor
                service={service}
                isSymbolFree={(next) => canChangeSymbol(document, service.symbol, next)}
                onChange={onChange}
                lineKind={lineKind}
                onLineKindChange={setLineKind}
                onAddBigBullet={onAddBigBullet}
                onDone={onExit}
                onDelete={() => setDeleting(true)}
            />
        ),
    };

    const without = deleteService(document, service.symbol);
    // Always rendered, so the pop-up can animate closed.
    const overlay = (
        <DeleteServiceDialog
            open={deleting}
            service={service}
            lines={document.lines.length - without.lines.length}
            // Those of a service with no symbol have none to lose.
            bullets={service.symbol === "" ? 0 : serviceBullets(document, service.symbol).length}
            onDelete={() => {
                updateDocument((doc) => deleteService(doc, service.symbol));
                onExit();
            }}
            onCancel={() => setDeleting(false)}
        />
    );
    if (deleting) return { popupOpen: true, sidebarPanel, overlay };

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    if (!from) {
        return {
            onCellClick,
            hint: [STR_SERVICE_START],
            cursor: hovered ? "pointer" : undefined,
            sidebarPanel,
            overlay,
        };
    }

    const aimed = hoverPosition && aim(hoverPosition);
    const target = aimed?.bullet;
    const drawn = target && drawnTo(target.id);
    const end = drawn && bulletPosition(document, target.id);
    /** Where the line would go: just as it would be placed on the bullet aimed at, else out toward the pointer. */
    const ghost = () => {
        if (!drawn) return aimed ? [traceLine({ from, to: aimed.position }, shapeTo(target?.id))] : [];
        const paths = linePaths(drawn);
        return drawn.lines.filter((line) => !document.lines.includes(line)).flatMap((line) => paths.get(line.id) ?? []);
    };
    return {
        onCellClick,
        hint: canFlip ? [STR_SERVICE_END, STR_SERVICE_FLIP] : [STR_SERVICE_END],
        cursor: end ? "pointer" : hovered ? "not-allowed" : "crosshair",
        gridLayer: (
            <>
                <LineGhost
                    paths={ghost()}
                    color={service.color}
                    lineStyle={service.lineStyle}
                />
                <BulletHighlight position={from} />
                {end && <BulletHighlight position={end} />}
            </>
        ),
        sidebarPanel,
        overlay,
    };
}
