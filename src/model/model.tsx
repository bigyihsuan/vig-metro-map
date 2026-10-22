import type { GridCoordinate } from "../util/grid";
import type { JSX } from "react/jsx-runtime";
import Bullet from "../components/bullets/Bullet";
import { v4 } from "uuid";

type BulletType = "regular" | "express" | "limited" | "bus-replacement";
export type BulletModel = {
    type: BulletType;
    coordinate: GridCoordinate;
    letter: string;
};

export function bullet({ type, coordinate, letter }: BulletModel): JSX.Element {
    const key = v4();
    switch (type) {
        case "regular":
            return <Bullet color="black" shape="circle" key={key} coordinate={coordinate} letter={letter} />;
        case "express":
            return <Bullet color="black" shape="diamond" key={key} coordinate={coordinate} letter={letter} />;
        case "limited":
            return <Bullet color="white" shape="circle" key={key} coordinate={coordinate} letter={letter} />;
        case "bus-replacement":
            return <Bullet color="gray" shape="circle" key={key} coordinate={coordinate} letter={letter} />;
    }
}
