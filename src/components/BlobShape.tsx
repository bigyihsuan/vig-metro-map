import type { JSX } from "react/jsx-runtime";
import type { LineEnds } from "../model/linePath";
import { blobCornerData, blobSpineData } from "./blobPathData";

type BlobShapeProps = {
    spine: readonly LineEnds[];
    /** How far it goes to each side of the spine, in world pixels. */
    halfWidthPx: number;
    color: string;
};

/** Everything within some distance of a blob's spine in one color, with its inner corners rounded. */
export default function BlobShape({ spine, halfWidthPx, color }: BlobShapeProps): JSX.Element {
    return (
        <>
            <path
                d={blobSpineData(spine)}
                fill="none"
                stroke={color}
                strokeWidth={halfWidthPx * 2}
                strokeLinecap="round"
            />
            <path
                d={blobCornerData(spine, halfWidthPx)}
                fill={color}
            />
        </>
    );
}
