import { useId } from "react";
import type { JSX } from "react/jsx-runtime";
import { Color } from "../constants/colors";
import { LINE_WIDTH, P_PX } from "../constants/units";
import type { MapDocument } from "../model/document";
import { elementRefProps, type ElementRef } from "../model/elementRef";
import { lineDrawGroups, linePaths, lowerJoinedLines } from "../model/line";
import type { LinePath } from "../model/linePath";
import { lineOutlineData, linePathData } from "./linePathData";

/** Width of the white outline on each side of a line. */
const OUTLINE_PX = P_PX / 2;
/** How far past a line's outline the lines it meets are redrawn, so that no faint edge of the outline shows. */
const JOINT_OVERLAP_PX = 1;
const GHOST_OPACITY = 0.4;

type LineStrokeProps = {
    path: LinePath;
    color: string;
    width?: number;
    /** Makes the line clickable, reporting this ref when clicked. */
    elementRef?: ElementRef;
};

/** One stroke of a line in world coordinates, with round ends centered on its bullets. */
export function LineStroke({ path, color, width = LINE_WIDTH, elementRef }: LineStrokeProps): JSX.Element {
    return (
        <path
            d={linePathData(path)}
            // Without this, the inside of a turn is filled, and clickable.
            fill="none"
            stroke={color}
            strokeWidth={width}
            strokeLinecap="round"
            {...(elementRef && elementRefProps(elementRef))}
        />
    );
}

/** Paths of lines of one color drawn translucent, as a placement preview. */
export function LineGhost({ paths, color }: { paths: readonly LinePath[]; color: string }): JSX.Element {
    return (
        // Faded as one, so that they do not show through each other where they meet.
        <g opacity={GHOST_OPACITY}>
            {paths.map((path, i) => (
                <LineStroke
                    key={i}
                    path={path}
                    color={color}
                />
            ))}
        </g>
    );
}

type LinesViewProps = {
    document: MapDocument;
    /** Makes the lines clickable. */
    inspectable?: boolean;
};

/**
 * Renders a document's lines, higher layers over lower ones, and later lines
 * over earlier ones in a layer. Lines of a layer that meet at a bullet are drawn
 * together, their outlines beneath all of their colors, so that one's outline
 * does not cut into the other where they meet. For lines that meet from different
 * layers, the lower one is drawn again over the part of the higher one's outline
 * that covers it, but still beneath the higher one's color.
 */
export default function LinesView({ document, inspectable = false }: LinesViewProps): JSX.Element {
    const paths = linePaths(document);
    const clipPrefix = useId();
    const refOf = (id: string): ElementRef | undefined => (inspectable ? { kind: "line", id } : undefined);
    return (
        <>
            {lineDrawGroups(document.lines).map((group) => {
                const drawn = group.flatMap((line) => {
                    const path = paths.get(line.id);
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
                        {drawn.map(({ line, path }) => {
                            const lower = lowerJoinedLines(document.lines, line);
                            if (lower.length === 0) return null;
                            const clipId = `${clipPrefix}-${line.id}`;
                            const margin = LINE_WIDTH / 2 + OUTLINE_PX + JOINT_OVERLAP_PX;
                            return (
                                <g key={`${line.id}-joints`}>
                                    <clipPath id={clipId}>
                                        <path d={lineOutlineData(path, margin)} />
                                    </clipPath>
                                    <g clipPath={`url(#${clipId})`}>
                                        {lower.map((l) => {
                                            const lowerPath = paths.get(l.id);
                                            return (
                                                lowerPath && (
                                                    <LineStroke
                                                        key={l.id}
                                                        path={lowerPath}
                                                        color={l.color}
                                                        elementRef={refOf(l.id)}
                                                    />
                                                )
                                            );
                                        })}
                                    </g>
                                </g>
                            );
                        })}
                        {drawn.map(({ line, path }) => (
                            <LineStroke
                                key={line.id}
                                path={path}
                                color={line.color}
                                elementRef={refOf(line.id)}
                            />
                        ))}
                    </g>
                );
            })}
        </>
    );
}
