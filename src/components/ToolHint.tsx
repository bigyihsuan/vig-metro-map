import Snackbar from "@mui/material/Snackbar";
import type { JSX } from "react/jsx-runtime";

type ToolHintProps = {
    /** The active tool's directions for its current state, one line each; none hides the snackbar. */
    lines?: readonly string[];
};

/**
 * The active tool's directions, in a snackbar at the bottom center of the
 * screen that stays up while the tool is in that state. Each state gets its
 * own snackbar: a change of lines replaces it with a new one.
 */
export default function ToolHint({ lines }: ToolHintProps): JSX.Element | null {
    if (!lines || lines.length === 0) return null;
    return (
        <Snackbar
            key={lines.join("\n")}
            open
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            message={lines.map((line) => (
                <div key={line}>{line}</div>
            ))}
        />
    );
}
