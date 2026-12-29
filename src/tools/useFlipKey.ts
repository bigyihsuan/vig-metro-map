import { useEffect, type Dispatch, type SetStateAction } from "react";

/** Key that flips the turn being drawn. */
const FLIP_KEY = "f";

/** Whether a key pressed with this element focused types into it. */
function isTextField(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && target.closest("input, textarea, [contenteditable]") !== null;
}

/** While enabled, toggles a tool's flipped state each time the flip key is pressed, except in a text field. */
export default function useFlipKey(enabled: boolean, setFlipped: Dispatch<SetStateAction<boolean>>): void {
    useEffect(() => {
        if (!enabled) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== FLIP_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (!isTextField(e.target)) setFlipped((f) => !f);
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [enabled, setFlipped]);
}
