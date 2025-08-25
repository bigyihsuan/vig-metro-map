import { Char } from "../interface/char.js";
import { Arrays } from "../shared/array.js";
import { Color, Colors } from "../shared/color.js";
import { Connection } from "../shared/connection.js";
import { P, U } from "../shared/constant.js";
import { PathDirective as Directive, svg, SvgOptions } from "../shared/svg.js";
import { Metro } from "./metro.js";
import { Station } from "./station.js";

/**
 * Line links together stations with a colored line.
 * There may or may not be bullets on this line, depending on the bullet styling.
 * When drawn, Line is a series of strokes connecting station bullets.
 *
 * TODO: handles for changing the line path?
 */
export class Line {
    constructor(
        public metro: Metro,
        public parentSvg: SVGElement,
        public name: string,
        public bullet: Char = new Char(name),
        public color: Color = Color.random(),
        public stations: Station[] = [],
        public conns: Connection[] = [],
    ) { }

    draw() {
        for (const { first, second } of Arrays.successivePairs(this.stations)) {
            const firstBullet = first.getBullet(this.bullet)!;
            const secondBullet = second.getBullet(this.bullet)!;

            const d = new Directive();
            d.moveTo(...firstBullet.pos.toReal().asTup());
            d.lineTo(...secondBullet.pos.toReal().asTup());

            const line = svg("path", {
                ...this.lineStyle,
                d: d.build(),
                id: `line-${this.name}`,
            }) as SVGPathElement;
            const padding = svg("path", {
                ...this.paddingStyle,
                d: d.build(),
                id: `line-${this.name}-padding`,
            }) as SVGPathElement;

            this.parentSvg.appendChild(padding);
            this.parentSvg.appendChild(line);

            // const diag = new Directive();
            // diag.moveTo(...secondBullet.pos.toReal().toPair());
            // diag.lineToRelative(-deltas.dy, -deltas.dy);

            // this.parentSvg.appendChild(
            //     svg("path", {
            //         ...this.paddingStyle,
            //         d: diag.build(),
            //     }) as SVGPathElement,
            // );
            // this.parentSvg.appendChild(
            //     svg("path", {
            //         ...this.lineStyle,
            //         d: diag.build(),
            //     }) as SVGPathElement,
        }
    }

    addStation(station: Station) {
        if (!station.hasBullet(this.bullet)) {
            throw Error(`station ${station.name} does not have bullet ${this.bullet}`);
        }
        this.stations.push(station);
    }

    get lineStyle(): SvgOptions {
        return {
            "stroke": this.color,
            "stroke-width": U,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "fill": "none",
        };
    }

    get paddingStyle(): SvgOptions {
        return {
            "stroke": Colors.white,
            "stroke-width": U + 2 * P,
            "stroke-linecap": "round",
            "stroke-linejoin": "round",
            "fill": "none",
        };
    }

    toJSON() {
        return {
            name: this.name,
            bullet: this.bullet,
            color: this.color,
            stations: this.stations.map((s) => s.name),
        };
    }
}
