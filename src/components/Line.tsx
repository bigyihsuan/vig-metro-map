import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { CELL_PX, LINE_WIDTH, P_PX } from "../constants/units";
import type { MapDocument } from "../model/document";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { joinedLines, lineEnds, type LineEnds } from "../model/line";

/** Width of the white outline on each side of a line. */
const OUTLINE_PX = P_PX / 2;
const GHOST_OPACITY = 0.4;

type LineStrokeProps = {
    ends: LineEnds;
    color: string;
    width?: number;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
    /** Makes the line clickable, reporting this ref when clicked. */
    elementRef?: ElementRef;
};

/** One stroke of a line in world coordinates, with round ends centered on its bullets. */
export function LineStroke({
    ends: { from, to },
    color,
    width = LINE_WIDTH,
    ghost = false,
    elementRef,
}: LineStrokeProps): JSX.Element {
    return (
        <line
            x1={from.x * CELL_PX}
            y1={from.y * CELL_PX}
            x2={to.x * CELL_PX}
            y2={to.y * CELL_PX}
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
                    const ends = lineEnds(document, line);
                    return ends ? [{ line, ends }] : [];
                });
                return (
                    <g key={group[0].id}>
                        {drawn.map(({ line, ends }) => (
                            <LineStroke
                                key={`${line.id}-outline`}
                                ends={ends}
                                color={Color.WHITE}
                                width={LINE_WIDTH + OUTLINE_PX * 2}
                            />
                        ))}
                        {drawn.map(({ line, ends }) => (
                            <LineStroke
                                key={line.id}
                                ends={ends}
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
