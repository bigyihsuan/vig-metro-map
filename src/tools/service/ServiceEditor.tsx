import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import type { JSX } from "react/jsx-runtime";
import ColorField from "../../components/ColorField";
import Fields from "../../components/Fields";
import { isValidSymbol } from "../../model/bullet";
import type { LineShape } from "../../model/linePath";
import type { Service } from "../../model/service";
import LineKindField from "./LineKindField";

type ServiceEditorProps = {
    service: Service;
    /** Whether the service may have this symbol. */
    isSymbolFree: (symbol: string) => boolean;
    onChange: (service: Service) => void;
    /** Kind of line being drawn. Not a property of the service. */
    lineKind: LineShape["kind"];
    onLineKindChange: (kind: LineShape["kind"]) => void;
    /** Called when the user confirms, with Enter or the Done button. */
    onDone: () => void;
    /** Called when the user presses the Delete button. */
    onDelete: () => void;
};

/**
 * A service's editable properties. The name and color change live; the symbol
 * changes on leaving its field or the dialog, since a half-typed symbol
 * could match the bullets of another service. Also chooses the kind of line to draw for it.
 */
export default function ServiceEditor({
    service,
    isSymbolFree,
    onChange,
    lineKind,
    onLineKindChange,
    onDone,
    onDelete,
}: ServiceEditorProps): JSX.Element {
    const [symbol, setSymbol] = useState(service.symbol);
    const free = isSymbolFree(symbol);

    const commitSymbol = () => {
        if (free && symbol !== service.symbol) onChange({ ...service, symbol });
    };

    return (
        <Fields
            onDone={onDone}
            doneDisabled={!free}
        >
            <TextField
                label="Symbol"
                size="small"
                autoFocus
                // Selected, so typing replaces it, such as a new service's placeholder.
                onFocus={(e) => e.target.select()}
                value={symbol}
                error={!free}
                helperText={free ? "0-2 characters" : "Another service has this symbol"}
                onChange={(e) => {
                    if (isValidSymbol(e.target.value)) setSymbol(e.target.value);
                }}
                onBlur={commitSymbol}
                onKeyDown={(e) => {
                    // Both go on to close the dialog, which does not blur the field first.
                    if (e.key === "Enter" || e.key === "Escape") commitSymbol();
                }}
            />
            <TextField
                label="Full name"
                size="small"
                value={service.name ?? ""}
                onChange={(e) => onChange({ ...service, name: e.target.value })}
            />
            <ColorField
                color={service.color}
                onChange={(color) => onChange({ ...service, color })}
            />
            <LineKindField
                kind={lineKind}
                onChange={onLineKindChange}
            />
            <Button
                size="small"
                variant="outlined"
                color="error"
                data-action="delete-service"
                onClick={onDelete}
            >
                Delete Service
            </Button>
        </Fields>
    );
}
