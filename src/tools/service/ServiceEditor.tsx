import TextField from "@mui/material/TextField";
import { useState } from "react";
import type { JSX } from "react/jsx-runtime";
import ColorField from "../../components/ColorField";
import Fields from "../../components/Fields";
import { isValidSymbol } from "../../model/bullet";
import type { Service } from "../../model/service";

type ServiceEditorProps = {
    service: Service;
    /** Whether the service may have this symbol. */
    isSymbolFree: (symbol: string) => boolean;
    onChange: (service: Service) => void;
    /** Called when the user confirms, with Enter or the Done button. */
    onDone: () => void;
};

/**
 * A service's editable properties. The name and color change live; the symbol
 * changes on leaving its field or the dialog, since a half-typed symbol
 * could match the bullets of another service.
 */
export default function ServiceEditor({ service, isSymbolFree, onChange, onDone }: ServiceEditorProps): JSX.Element {
    const [symbol, setSymbol] = useState(service.symbol);
    const free = isSymbolFree(symbol);

    const commitSymbol = () => {
        if (free && symbol !== service.symbol) onChange({ ...service, symbol });
    };

    return (
        <Fields
            onDone={onDone}
            doneDisabled={!free}>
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
        </Fields>
    );
}
