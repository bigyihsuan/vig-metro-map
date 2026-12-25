import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import type { JSX } from "react/jsx-runtime";
import type { Service } from "../../model/service";

type DeleteServiceDialogProps = {
    open: boolean;
    service: Service;
    /** How many lines are deleted with the service. */
    lines: number;
    /** How many bullets lose their symbol. */
    bullets: number;
    onDelete: () => void;
    /** Called when the user keeps the service (Escape, click or right-click away, or the Cancel button). */
    onCancel: () => void;
};

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;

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
    return (
        <Dialog
            open={open}
            onClose={onCancel}
            aria-labelledby="delete-service-title"
            aria-describedby="delete-service-text"
            onContextMenu={(e) => {
                // Right-clicking closes it, as clicking away does.
                e.preventDefault();
                onCancel();
            }}>
            <DialogTitle id="delete-service-title">Are you sure?</DialogTitle>
            <DialogContent>
                <DialogContentText id="delete-service-text">
                    {`This deletes ${name ? `the ${name} service` : "this service"} and its ${count(lines, "line")}.`}
                    {bullets > 0 && ` ${count(bullets, "bullet")} will be left with no symbol.`}
                    {" This cannot be undone."}
                </DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button
                    autoFocus
                    onClick={onCancel}>
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    color="error"
                    onClick={onDelete}>
                    Delete
                </Button>
            </DialogActions>
        </Dialog>
    );
}
