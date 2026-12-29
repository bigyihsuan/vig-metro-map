import type { JSX } from "react/jsx-runtime";
import type { Point } from "../model/point";
import { BIG_BULLET_DIAMETER, serviceAppearance, type Service } from "../model/service";
import BulletView from "./Bullet";

type BigBulletViewProps = {
    service: Service;
    /** The cell to center it on. */
    point: Point;
    /** Draw translucent, as a placement preview. */
    ghost?: boolean;
};

/** Renders a big bullet of a service, in the service's symbol, color and bullet shape. */
export default function BigBulletView({ service, point, ghost }: BigBulletViewProps): JSX.Element {
    return (
        <BulletView
            bullet={serviceAppearance(service, point)}
            diameter={BIG_BULLET_DIAMETER}
            ghost={ghost}
        />
    );
}
