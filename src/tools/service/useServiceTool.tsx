import { useState } from "react";
import { LineGhost } from "../../components/Line";
import { STR_FLIP, STR_SERVICE_END, STR_SERVICE_START } from "../../constants/strings";
import {
    bulletAt,
    bulletPosition,
    diagonalTurnStart,
    linePaths,
    snapToBullet,
    turn135Options,
    turn45Start,
    turnStart,
} from "../../model/line";
import { headingAcross, otherLeg, STRAIGHT, traceLine, type LineShape } from "../../model/linePath";
import type { Point, Position } from "../../model/point";
import { bulletsBlankedWith, deleteService, drawServiceLine, editService, getService } from "../../model/service";
import { BulletHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import useFlipKey from "../useFlipKey";
import DeleteServiceDialog from "./DeleteServiceDialog";
import type { LineKind } from "./LineKindField";
import ServiceEditor from "./ServiceEditor";

type ServiceOptions = {
    /** ID of the service to edit and draw. */
    serviceId: string | null;
    /** Starts the Add Big Bullet tool for the service. */
    onAddBigBullet: () => void;
    /** Leaves the tool. */
    onExit: () => void;
};

/**
 * Service tool, for the service clicked in the sidebar: shows a dialog over the
 * sidebar for its properties, and draws its lines on the map once a kind of line is chosen there.
 * Escape, right-clicking or the kind's button again stops drawing, but keeps the dialog open;
 * Escape or right-clicking while not drawing closes it.
 * While drawing, clicking a bullet starts a line there, drawn translucent out to the pointer;
 * clicking a second one adds the line in the service's color and line style, gives them and
 * every bullet on its way the service's symbol and bullet shape, dividing it there, and starts over for the next line.
 * The dialog has a choice of straight lines, 90-degree turns with straight or diagonal legs, or 45- or 135-degree turns. A straight line snaps to
 * the nearest multiple of 45 degrees, and only joins bullets at one (see `snapToBullet`). A turn starts across
 * its station's row of bullets (see `turnStart`, `diagonalTurnStart` and `turn45Start`), until the flip key turns it the other way.
 * For a 135-degree turn, the flip key goes through all of the ways it can take (see `turn135Options`).
 * The dialog also starts the Add Big Bullet tool for the service.
 * The dialog's Delete button deletes the service, once the user confirms it in a pop-up.
 */
export default function useServiceTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { serviceId, onAddBigBullet, onExit }: ServiceOptions,
): ToolController {
    /** ID of the bullet the line in progress starts at. */
    const [startId, setStartId] = useState<string | null>(null);

    /** Whether the pop-up that confirms deleting the service is open. */
    const [deleting, setDeleting] = useState(false);

    /** Kind of line to draw, or null while not drawing. Kept from one line to the next, until the tool is left. */
    const [lineKind, setLineKind] = useState<LineKind | null>(null);
    /** How many times the turn in progress has been flipped from the way it would take by itself. */
    const [flips, setFlips] = useState(0);
    /** For turns with only two ways to take: whether it takes the other one. */
    const flipped = flips % 2 === 1;

    if (!active && lineKind) setLineKind(null);
    if (!lineKind && startId) setStartId(null);
    if (!startId && flips > 0) setFlips(0);
    if (!active && deleting) setDeleting(false);

    const canFlip = active && startId !== null && lineKind !== null && lineKind !== "straight" && !deleting;
    useFlipKey(canFlip, () => setFlips((n) => n + 1));

    const service = serviceId === null ? undefined : getService(document, serviceId);
    if (!active || !service) return {};

    /** The shape of a line from the starting bullet to the one with this ID, or to the pointer if there is none yet. */
    const shapeTo = (id?: string): LineShape => {
        if (startId === null || lineKind === null || lineKind === "straight") return STRAIGHT;
        const to = id === undefined ? hoverPosition : bulletPosition(document, id);
        if (lineKind === "turn135") {
            const options = to ? turn135Options(document, startId, to, id) : [];
            // There are none to where it starts.
            return options.length > 0 ? options[flips % options.length] : STRAIGHT;
        }
        if (lineKind === "turn45") {
            const leg = to ? turn45Start(document, startId, to, id) : "straight";
            return { kind: "turn45", first: flipped ? otherLeg(leg) : leg };
        }
        const first = (lineKind === "turn" ? turnStart : diagonalTurnStart)(document, startId, id);
        return { kind: "turn", first: flipped ? headingAcross(first) : first };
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

    const sidebarPanel = {
        title: "Service",
        onClose: onExit,
        content: (
            // Keyed by service, so opening another while the drawer slides out starts the fields afresh.
            <ServiceEditor
                key={service.id}
                service={service}
                onChange={(next) => updateDocument((doc) => editService(doc, next))}
                lineKind={lineKind}
                onLineKindChange={(kind) => {
                    setLineKind(kind);
                    setFlips(0);
                }}
                onAddBigBullet={onAddBigBullet}
                onDone={onExit}
                onDelete={() => setDeleting(true)}
            />
        ),
    };

    const without = deleteService(document, service.id);
    // Always rendered, so the pop-up can animate closed.
    const overlay = (
        <DeleteServiceDialog
            open={deleting}
            service={service}
            lines={document.lines.length - without.lines.length}
            bullets={bulletsBlankedWith(document, service).length}
            onDelete={() => {
                updateDocument((doc) => deleteService(doc, service.id));
                onExit();
            }}
            onCancel={() => setDeleting(false)}
        />
    );
    if (deleting) return { popupOpen: true, sidebarPanel, overlay };
    if (!lineKind) return { sidebarPanel, overlay };

    const exitMode = () => setLineKind(null);

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    if (!from) {
        return {
            onCellClick,
            hint: [STR_SERVICE_START],
            cursor: hovered ? "pointer" : undefined,
            exitMode,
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
        hint: canFlip ? [STR_SERVICE_END, STR_FLIP] : [STR_SERVICE_END],
        cursor: end ? "pointer" : hovered ? "not-allowed" : "crosshair",
        exitMode,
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
