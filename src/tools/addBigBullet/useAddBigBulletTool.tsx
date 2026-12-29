import BigBulletView from "../../components/BigBullet";
import { STR_BIG_BULLET_START } from "../../constants/strings";
import type { Point } from "../../model/point";
import { addBigBullet, canPlaceBigBullet, getService } from "../../model/service";
import type { ToolContext, ToolController } from "../tool";

type AddBigBulletOptions = {
    /** ID of the service whose big bullet to add, set by the service's dialog that starts the tool. */
    serviceId: string | null;
    /** Leaves the tool, back to the service's dialog. */
    onExit: () => void;
};

/**
 * Add Big Bullet tool, started from a service's dialog: a ghost of the
 * service's big bullet follows the pointer, snapped to the cell under it,
 * where it may be placed (see `canPlaceBigBullet`). Clicking places it there
 * and goes back to the service's dialog.
 */
export default function useAddBigBulletTool(
    { active, document, updateDocument, hoverCell }: ToolContext,
    { serviceId, onExit }: AddBigBulletOptions,
): ToolController {
    const service = serviceId === null ? undefined : getService(document, serviceId);
    if (!active || !service) return {};

    const onCellClick = (cell: Point) => {
        if (!canPlaceBigBullet(document, cell)) return;
        updateDocument((doc) => addBigBullet(doc, service.id, cell));
        onExit();
    };

    const ghostCell = hoverCell && canPlaceBigBullet(document, hoverCell) ? hoverCell : null;
    return {
        onCellClick,
        hint: [STR_BIG_BULLET_START],
        cursor: ghostCell ? "crosshair" : hoverCell ? "not-allowed" : undefined,
        gridLayer: ghostCell && (
            <BigBulletView
                service={service}
                point={ghostCell}
                ghost
            />
        ),
    };
}
