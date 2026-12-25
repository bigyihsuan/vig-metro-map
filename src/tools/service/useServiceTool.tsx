import { useState } from "react";
import { LineStroke } from "../../components/Line";
import { STR_SERVICE_END, STR_SERVICE_START } from "../../constants/strings";
import { bulletAt, bulletPosition } from "../../model/line";
import type { Point, Position } from "../../model/point";
import { canChangeSymbol, drawServiceLine, editService, getService, type Service } from "../../model/service";
import { BulletHighlight } from "../inspect/SelectionHighlight";
import type { ToolContext, ToolController } from "../tool";
import ServiceEditor from "./ServiceEditor";

type ServiceOptions = {
    /** Symbol of the service to edit and draw. */
    symbol: string | null;
    /** Called when the user changes the service's symbol, which is what identifies it. */
    onSymbolChange: (symbol: string) => void;
    /** Leaves the tool. */
    onExit: () => void;
};

/**
 * Service tool, for the service clicked in the sidebar: shows a dialog over the
 * sidebar for its properties, and draws its lines on the map meanwhile.
 * Clicking a bullet starts a line there, drawn translucent out to the pointer;
 * clicking a second one adds the line in the service's color, gives them and
 * every bullet on its way the service's symbol, dividing it there, and starts over for the next line.
 */
export default function useServiceTool(
    { active, document, updateDocument, hoverPosition }: ToolContext,
    { symbol, onSymbolChange, onExit }: ServiceOptions,
): ToolController {
    /** ID of the bullet the line in progress starts at. */
    const [startId, setStartId] = useState<string | null>(null);

    if (!active && startId) setStartId(null);
    const service = symbol === null ? undefined : getService(document, symbol);
    if (!active || !service) return {};

    const canDrawTo = (id: string) => startId !== null && drawServiceLine(document, service, startId, id) !== document;

    const onCellClick = (_point: Point, _client: { x: number; y: number }, _target: Element, position: Position) => {
        const bullet = bulletAt(document, position);
        if (!bullet) return;
        if (!startId) {
            setStartId(bullet.id);
            return;
        }
        if (!canDrawTo(bullet.id)) return;
        updateDocument((doc) => drawServiceLine(doc, service, startId, bullet.id));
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
                onDone={onExit}
            />
        ),
    };

    const hovered = hoverPosition ? bulletAt(document, hoverPosition) : undefined;
    const from = startId && bulletPosition(document, startId);
    if (!from) {
        return { onCellClick, hint: [STR_SERVICE_START], cursor: hovered ? "pointer" : undefined, sidebarPanel };
    }

    const end = hovered && canDrawTo(hovered.id) ? bulletPosition(document, hovered.id) : null;
    /** The line's loose end: on the bullet it would go to, else at the pointer. */
    const to = end ?? hoverPosition;
    return {
        onCellClick,
        hint: [STR_SERVICE_END],
        cursor: end ? "pointer" : hovered ? "not-allowed" : "crosshair",
        gridLayer: (
            <>
                {to && (
                    <LineStroke
                        ends={{ from, to }}
                        color={service.color}
                        ghost
                    />
                )}
                <BulletHighlight position={from} />
                {end && <BulletHighlight position={end} />}
            </>
        ),
        sidebarPanel,
    };
}
