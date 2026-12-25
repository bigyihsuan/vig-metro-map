import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { LINE_WIDTH, P_PX } from "../constants/units";
import type { MapDocument } from "../model/document";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { joinedLines, linePath } from "../model/line";
import type { LinePath } from "../model/linePath";
import { linePathData } from "./linePathData";

/** Width of the white outline on each side of a line. */
const OUTLINE_PX = P_PX / 2;
const GHOST_OPACITY = 0.4;

type LineStrokeProps = {
    path: LinePath;
    color: string;
    width?: number;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
    /** Makes the line clickable, reporting this ref when clicked. */
    elementRef?: ElementRef;
};

/** One stroke of a line in world coordinates, with round ends centered on its bullets. */
export function LineStroke({
    path,
    color,
    width = LINE_WIDTH,
    ghost = false,
    elementRef,
}: LineStrokeProps): JSX.Element {
    return (
        <path
            d={linePathData(path)}
            // Without this, the inside of a turn is filled, and clickable.
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinecap="round"
            opacity={ghost ? GHOST_OPACITY : undefined}
            {...(elementRef && elementRefProps(elementRef))}
        />
    );
}

type LinesViewProps = {
    document: MapDocument;
    /** Makes the lines clickable. */
    inspectable?: boolean;
};

/**
 * Renders a document's lines, later ones over earlier ones. Lines that meet at
 * a bullet are drawn together, their outlines beneath all of their colors, so
 * that one's outline does not cut into the other where they meet.
 */
export default function LinesView({ document, inspectable = false }: LinesViewProps): JSX.Element {
    return (
        <>
            {joinedLines(document.lines).map((group) => {
                const drawn = group.flatMap((line) => {
                    const path = linePath(document, line);
                    return path ? [{ line, path }] : [];
                });
                return (
                    <g key={group[0].id}>
                        {drawn.map(({ line, path }) => (
                            <LineStroke
                                key={`${line.id}-outline`}
                                path={path}
                                color={Color.WHITE}
                                width={LINE_WIDTH + OUTLINE_PX * 2}
                            />
                        ))}
                        {drawn.map(({ line, path }) => (
                            <LineStroke
                                key={line.id}
                                path={path}
                                color={line.color}
                                elementRef={inspectable ? { kind: "line", id: line.id } : undefined}
                            />
                        ))}
                    </g>
                );
            })}
        </>
    );
}
