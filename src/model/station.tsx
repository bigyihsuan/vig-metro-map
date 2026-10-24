import type { JSX } from "react/jsx-runtime";
import { type BulletModel } from "./bullet";
import Station from "../components/station/Station";

export type StationModel = {
    name: string;
    bullets: BulletModel[];
};

export function station({ name, bullets }: StationModel): JSX.Element {
    return <Station name={name} bullets={bullets} />;
}
