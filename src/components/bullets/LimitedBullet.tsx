import type { JSX } from "react/jsx-runtime";
import Bullet, { type BulletProps } from "./Bullet";

export default function LimitedBullet({ coordinate, letter }: BulletProps): JSX.Element {
    return <Bullet coordinate={coordinate} letter={letter} color={"white"} shape={"circle"} />;
}
