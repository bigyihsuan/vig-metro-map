import type { JSX } from "react/jsx-runtime";

export default function Bullet(): JSX.Element {
    return (
        <svg>
            <circle cx={50} cy={50} r={50} />
        </svg>
    );
}
