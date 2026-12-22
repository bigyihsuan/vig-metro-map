import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import { useState, type KeyboardEvent, type ReactNode } from "react";
import type { JSX } from "react/jsx-runtime";
import BulletFields from "../../components/BulletFields";
import type { MapDocument } from "../../model/document";
import { getBullet, getStation, renameStation, replaceBullet, type ElementRef } from "../../model/elementRef";
import { isValidStationName } from "../../model/station";
import type { ToolContext } from "../tool";

type InspectorProps = {
    document: MapDocument;
    selected: ElementRef;
    updateDocument: ToolContext["updateDocument"];
    /** Called when the user confirms with Enter. */
    onDone: () => void;
};

/**
 * The selected element's editable properties, all but its position. Changes
 * apply to the document as they are made.
 */
export default function Inspector({ document, selected, updateDocument, onDone }: InspectorProps): JSX.Element | null {
    if (selected.kind === "stationLabel") {
        const station = getStation(document, selected);
        if (!station) return null;
        return (
            <StationNameField
                initialName={station.label.name}
                onChange={(name) => updateDocument((doc) => renameStation(doc, selected.station, name))}
                onDone={onDone}
            />
        );
    }

    const bullet = getBullet(document, selected);
    if (!bullet) return null;
    return (
        <Fields onDone={onDone}>
            <BulletFields
                bullet={bullet}
                onChange={(next) => updateDocument((doc) => replaceBullet(doc, selected, next))}
                autoFocusSymbol
            />
        </Fields>
    );
}

type StationNameFieldProps = {
    initialName: string;
    /** Called with each valid name as it is typed. */
    onChange: (name: string) => void;
    onDone: () => void;
};

function StationNameField({ initialName, onChange, onDone }: StationNameFieldProps): JSX.Element {
    // Kept apart from the document so the field can be blank for a moment
    // while the document keeps the last valid name.
    const [name, setName] = useState(initialName);
    const valid = isValidStationName(name);

    return (
        <Fields onDone={onDone} doneDisabled={!valid}>
            <TextField
                label="Station name"
                size="small"
                autoFocus
                multiline
                value={name}
                error={!valid}
                helperText={valid ? "Shift+Enter for a new line" : "A station needs a name"}
                onChange={(e) => {
                    const next = e.target.value;
                    setName(next);
                    if (isValidStationName(next)) onChange(next);
                }}
            />
        </Fields>
    );
}

type FieldsProps = {
    children: ReactNode;
    onDone: () => void;
    /** Blocks Enter from closing while true. */
    doneDisabled?: boolean;
};

/** Lays out an inspector's fields; Enter anywhere in them calls `onDone`. */
function Fields({ children, onDone, doneDisabled = false }: FieldsProps): JSX.Element {
    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        // Shift+Enter is left alone, for line breaks in multi-line fields.
        if (e.key !== "Enter" || e.shiftKey) return;
        e.preventDefault();
        if (!doneDisabled) onDone();
    };

    return (
        <Stack spacing={2} sx={{ p: 2 }} onKeyDown={onKeyDown}>
            {children}
        </Stack>
    );
}
