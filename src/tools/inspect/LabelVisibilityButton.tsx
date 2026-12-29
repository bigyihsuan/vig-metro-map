import VisibilityIcon from "@mui/icons-material/Visibility";
import VisibilityOffIcon from "@mui/icons-material/VisibilityOff";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import type { JSX } from "react/jsx-runtime";

type LabelVisibilityButtonProps = {
    hidden: boolean;
    /** Name of the station whose label it is, or none if the button is for all of them. */
    of?: string;
    onChange: (hidden: boolean) => void;
};

/** Hides or shows station labels: an open eye while they are shown, a struck-out one while they are hidden. */
export default function LabelVisibilityButton({ hidden, of, onChange }: LabelVisibilityButtonProps): JSX.Element {
    const verb = hidden ? "Show" : "Hide";
    const Icon = hidden ? VisibilityOffIcon : VisibilityIcon;
    return (
        <Tooltip title={of === undefined ? `${verb} all labels` : `${verb} label`}>
            <IconButton
                size="small"
                aria-label={of === undefined ? `${verb} all labels` : `${verb} label of ${of}`}
                // Marked as an action so Enter on it presses it instead of closing the dialog.
                data-action="label-visibility"
                onClick={() => onChange(!hidden)}
            >
                <Icon
                    fontSize="small"
                    color={hidden ? "disabled" : "action"}
                />
            </IconButton>
        </Tooltip>
    );
}
