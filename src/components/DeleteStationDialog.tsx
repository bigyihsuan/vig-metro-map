import type { JSX } from "react/jsx-runtime";
import { countOf, singleLine } from "../constants/strings";
import { deleteStation, type MapDocument } from "../model/document";
import type { Station } from "../model/station";
import ConfirmDeleteDialog from "./ConfirmDeleteDialog";

type DeleteStationDialogProps = {
    open: boolean;
    document: MapDocument;
    station: Station;
    /** Called once the user confirms deleting the station. */
    onDelete: () => void;
    /** Called when the user keeps the station. */
    onCancel: () => void;
};

/** Asks the user to confirm deleting a station, saying what is deleted with it. */
export default function DeleteStationDialog({
    open,
    document,
    station,
    onDelete,
    onCancel,
}: DeleteStationDialogProps): JSX.Element {
    const without = deleteStation(document, station.id);
    const lineCount = document.lines.length - without.lines.length;
    const transferCount = document.transfers.length - without.transfers.length;
    const connected =
        countOf(lineCount, "line") + (transferCount > 0 ? ` and ${countOf(transferCount, "transfer")}` : "");
    return (
        <ConfirmDeleteDialog
            open={open}
            onDelete={onDelete}
            onCancel={onCancel}
        >
            {`This deletes ${singleLine(station.label.name)}, with its ${countOf(station.bullets.length, "bullet")} and the ${connected} connected to it.`}
        </ConfirmDeleteDialog>
    );
}
