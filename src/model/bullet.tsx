import type { GridCoordinate } from "../util/grid";
import Bullet, { type BulletProps } from "../components/bullets/Bullet";
import { v4 } from "uuid";
import type { ReactElement } from "react";

type BulletType = "regular" | "express" | "limited" | "bus-replacement";
export type BulletModel = {
    type: BulletType;
    coordinate: GridCoordinate;
    letter: string;
};

export function bullet({ type, coordinate, letter }: BulletModel): ReactElement<BulletProps> {
    switch (type) {
        case "regular":
            return <Bullet color="black" shape="circle" key={v4()} coordinate={coordinate} letter={letter} />;
        case "express":
            return <Bullet color="black" shape="diamond" key={v4()} coordinate={coordinate} letter={letter} />;
        case "limited":
            return <Bullet color="white" shape="circle" key={v4()} coordinate={coordinate} letter={letter} />;
        case "bus-replacement":
            return <Bullet color="gray" shape="circle" key={v4()} coordinate={coordinate} letter={letter} />;
    }
}
