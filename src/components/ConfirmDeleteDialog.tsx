import Button from "@mui/material/Button";
import Dialog from "@mui/material/Dialog";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogContentText from "@mui/material/DialogContentText";
import DialogTitle from "@mui/material/DialogTitle";
import { useId, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";

type ConfirmDeleteDialogProps = {
    open: boolean;
    /** Text saying what is deleted, and what else on the map changes with it. */
    children: ReactNode;
    onDelete: () => void;
    /** Called when the user backs out (Escape, click or right-click away, or the Cancel button). */
    onCancel: () => void;
};

/** Pop-up that asks the user to confirm a deletion. */
export default function ConfirmDeleteDialog({
    open,
    children,
    onDelete,
    onCancel,
}: ConfirmDeleteDialogProps): JSX.Element {
    const id = useId();
    return (
        <Dialog
            open={open}
            onClose={onCancel}
            aria-labelledby={`${id}-title`}
            aria-describedby={`${id}-text`}
            onContextMenu={(e) => {
                // Right-clicking closes it, as clicking away does.
                e.preventDefault();
                onCancel();
            }}
        >
            <DialogTitle id={`${id}-title`}>Are you sure?</DialogTitle>
            <DialogContent>
                <DialogContentText id={`${id}-text`}>{children} This cannot be undone.</DialogContentText>
            </DialogContent>
            <DialogActions>
                <Button
                    autoFocus
                    onClick={onCancel}
                >
                    Cancel
                </Button>
                <Button
                    variant="contained"
                    color="error"
                    onClick={onDelete}
                >
                    Delete
                </Button>
            </DialogActions>
        </Dialog>
    );
}
