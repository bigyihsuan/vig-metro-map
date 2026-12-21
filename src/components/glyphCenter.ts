import { useSyncExternalStore } from "react";

/** Offset from the text origin (alphabetic baseline, start) to the center of the glyphs' ink. */
export type GlyphCenter = { x: number; y: number };

const cache = new Map<string, GlyphCenter>();
/** Keys whose font load is in flight, so each is requested once however many bullets use it. */
const pending = new Set<string>();
/** Keys whose font load has finished: cache whatever they measure next, loaded or not. */
const settled = new Set<string>();
const listeners = new Set<() => void>();
let version = 0;
let ctx: CanvasRenderingContext2D | null | undefined;

function measure(font: string, text: string): GlyphCenter {
    const key = `${font}\u0000${text}`;
    const hit = cache.get(key);
    if (hit) return hit;

    ctx ??= document.createElement("canvas").getContext("2d");
    if (!ctx) return { x: 0, y: 0 };
    ctx.font = font;
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const m = ctx.measureText(text);
    // Ink spans x ∈ [-left, right] and y ∈ [-ascent, descent] around the origin.
    const center = {
        x: (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2,
        y: (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2,
    };
    // Cache only real-font metrics, so fallback-font metrics are not kept. Once
    // a load has settled, cache anyway: a font that failed to load won't retry.
    if (settled.has(key) || document.fonts.check(font, text)) {
        cache.set(key, center);
    } else if (!pending.has(key)) {
        pending.add(key);
        const done = () => {
            pending.delete(key);
            settled.add(key);
            notify();
        };
        document.fonts.load(font, text).then(done, done);
    }
    return center;
}

/** Re-render every subscriber once, so each re-measures with the loaded font. */
function notify(): void {
    version++;
    listeners.forEach((l) => l());
}

function subscribe(l: () => void): () => void {
    listeners.add(l);
    return () => listeners.delete(l);
}

/**
 * The center of `text`'s ink when drawn in CSS `font`, relative to its
 * start/alphabetic-baseline origin. Re-renders once the font has loaded.
 */
export function useGlyphCenter(font: string, text: string): GlyphCenter {
    useSyncExternalStore(subscribe, () => version);
    return measure(font, text);
}
