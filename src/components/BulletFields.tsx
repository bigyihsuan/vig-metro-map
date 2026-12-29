import TextField from "@mui/material/TextField";
import type { JSX } from "react/jsx-runtime";
import { isValidSymbol, type BulletAppearance } from "../model/bullet";
import BulletShapeField from "./BulletShapeField";
import ColorField from "./ColorField";

type BulletFieldsProps<B extends BulletAppearance> = {
    bullet: B;
    onChange: (bullet: B) => void;
    /** Whether the symbol field takes focus when mounted. */
    autoFocusSymbol?: boolean;
};

/** Form fields for a bullet's symbol, color and shape. */
export default function BulletFields<B extends BulletAppearance>({
    bullet,
    onChange,
    autoFocusSymbol = false,
}: BulletFieldsProps<B>): JSX.Element {
    return (
        <>
            <TextField
                label="Symbol"
                size="small"
                autoFocus={autoFocusSymbol}
                value={bullet.symbol}
                helperText="0-2 characters"
                onChange={(e) => {
                    if (isValidSymbol(e.target.value)) {
                        onChange({ ...bullet, symbol: e.target.value });
                    }
                }}
            />

            <ColorField
                color={bullet.color}
                onChange={(color) => onChange({ ...bullet, color })}
            />

            <BulletShapeField
                bullet={bullet}
                onChange={(shape) => onChange({ ...bullet, shape })}
            />
        </>
    );
}
