import Button from "@mui/material/Button";
import TextField from "@mui/material/TextField";
import { useState } from "react";
import type { JSX } from "react/jsx-runtime";
import BulletIcon from "../../components/BulletIcon";
import BulletShapeField from "../../components/BulletShapeField";
import ColorField from "../../components/ColorField";
import Fields from "../../components/Fields";
import LineStyleField from "../../components/LineStyleField";
import { isValidSymbol } from "../../model/bullet";
import type { LineShape } from "../../model/linePath";
import { serviceAppearance, type Service } from "../../model/service";
import LineKindField from "./LineKindField";

/** Size of the bullet in the Add Big Bullet button's label, in CSS px. */
const LABEL_BULLET_PX = 20;

type ServiceEditorProps = {
    service: Service;
    onChange: (service: Service) => void;
    /** Kind of line being drawn. Not a property of the service. */
    lineKind: LineShape["kind"];
    onLineKindChange: (kind: LineShape["kind"]) => void;
    /** Called when the user presses the Add Big Bullet button. */
    onAddBigBullet: () => void;
    /** Called when the user confirms, with Enter or the Done button. */
    onDone: () => void;
    /** Called when the user presses the Delete button. */
    onDelete: () => void;
};

/**
 * A service's editable properties. The name, color, line style and bullet shape change live; the symbol
 * changes on leaving its field or the dialog, since a half-typed symbol
 * could divide lines at bullets that happen to match it. Also chooses the kind of line to draw for it.
 */
export default function ServiceEditor({
    service,
    onChange,
    lineKind,
    onLineKindChange,
    onAddBigBullet,
    onDone,
    onDelete,
}: ServiceEditorProps): JSX.Element {
    const [symbol, setSymbol] = useState(service.symbol);

    const commitSymbol = () => {
        if (symbol !== service.symbol) onChange({ ...service, symbol });
    };

    return (
        <Fields onDone={onDone}>
            <TextField
                label="Symbol"
                size="small"
                autoFocus
                // Selected, so typing replaces it, such as a new service's placeholder.
                onFocus={(e) => e.target.select()}
                value={symbol}
                helperText="0-2 characters"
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
            <LineStyleField
                lineStyle={service.lineStyle}
                onChange={(lineStyle) => onChange({ ...service, lineStyle })}
            />
            <BulletShapeField
                label="Bullet shape"
                bullet={serviceAppearance(service)}
                onChange={(bulletShape) => onChange({ ...service, bulletShape })}
                action="bullet-shape"
            />
            <LineKindField
                kind={lineKind}
                onChange={onLineKindChange}
            />
            <Button
                size="small"
                variant="outlined"
                data-action="add-big-bullet"
                onClick={onAddBigBullet}
                // The capitals' middle is a little above the line's, so the bullet is raised to match.
                sx={{ gap: 0.75, "& > svg": { transform: "translateY(-1.25px)" } }}
            >
                <span>Add Big</span>
                <BulletIcon
                    bullet={serviceAppearance(service)}
                    size={LABEL_BULLET_PX}
                />
                <span>Bullet</span>
            </Button>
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
