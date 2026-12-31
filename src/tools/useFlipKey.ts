import { useEffect } from "react";

/** Key that flips the turn being drawn. */
const FLIP_KEY = "f";

/** Whether a key pressed with this element focused types into it. */
function isTextField(target: EventTarget | null): boolean {
    return target instanceof HTMLElement && target.closest("input, textarea, [contenteditable]") !== null;
}

/** While enabled, calls `onFlip` each time the flip key is pressed, except in a text field. */
export default function useFlipKey(enabled: boolean, onFlip: () => void): void {
    useEffect(() => {
        if (!enabled) return;
        const onKeyDown = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== FLIP_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
            if (!isTextField(e.target)) onFlip();
        };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [enabled, onFlip]);
}
