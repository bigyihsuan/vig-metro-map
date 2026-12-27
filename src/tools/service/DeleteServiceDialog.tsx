import type { JSX } from "react/jsx-runtime";
import ConfirmDeleteDialog from "../../components/ConfirmDeleteDialog";
import { countOf } from "../../constants/strings";
import type { Service } from "../../model/service";

type DeleteServiceDialogProps = {
    open: boolean;
    service: Service;
    /** How many lines are deleted with the service. */
    lines: number;
    /** How many bullets lose their symbol. */
    bullets: number;
    onDelete: () => void;
    /** Called when the user keeps the service. */
    onCancel: () => void;
};

/** Asks the user to confirm deleting a service, saying what it changes on the map. */
export default function DeleteServiceDialog({
    open,
    service,
    lines,
    bullets,
    onDelete,
    onCancel,
}: DeleteServiceDialogProps): JSX.Element {
    const name = [service.symbol, service.name && `(${service.name})`].filter(Boolean).join(" ");
    const bigBullets = service.bigBullets.length;
    const deleted = [countOf(lines, "line"), bigBullets > 0 && countOf(bigBullets, "big bullet")].filter(Boolean);
    return (
        <ConfirmDeleteDialog
            open={open}
            onDelete={onDelete}
            onCancel={onCancel}
        >
            {`This deletes ${name ? `the ${name} service` : "this service"} and its ${deleted.join(" and ")}.`}
            {bullets > 0 && ` ${countOf(bullets, "bullet")} will be left with no symbol.`}
        </ConfirmDeleteDialog>
    );
}
