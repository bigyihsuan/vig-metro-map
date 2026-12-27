import Box from "@mui/material/Box";
import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { APP_NAME } from "../constants/strings";
import { createBulletAppearance } from "../model/bullet";
import BulletIcon from "./BulletIcon";

const BULLET_SIZE_PX = 28;

const ORIGIN = { x: 0, y: 0 };
const BULLETS = [
    createBulletAppearance(ORIGIN, "V", { color: Color.ORANGE }),
    createBulletAppearance(ORIGIN, "G", { color: Color.LIME }),
    createBulletAppearance(ORIGIN, "N", { color: Color.YELLOW }),
    createBulletAppearance(ORIGIN, "L", { color: Color.GRAY }),
];

/** The app's name as a row of bullets, read out by screen readers as the full name. */
export default function AppTitle(): JSX.Element {
    return (
        <Box
            component="span"
            role="img"
            aria-label={APP_NAME}
            // Not inline, or the bullets would align to the text baseline and sit too low.
            // Sized to its content, since the sidebar measures it for its minimum width.
            sx={{ display: "flex", width: "max-content", gap: 0.5 }}
        >
            {BULLETS.map((bullet) => (
                <BulletIcon
                    key={bullet.symbol}
                    bullet={bullet}
                    size={BULLET_SIZE_PX}
                    // Same as the fill, so no bullet shows an outline.
                    outlineColor={bullet.color}
                />
            ))}
        </Box>
    );
}
