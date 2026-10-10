import { Metro } from "./metro/metro.js";
import { Pos } from "./shared/pos.js";
import { Station } from "./metro/station.js";
import { Dirs } from "./shared/dir.js";
import { CELL_WIDTH_PX } from "./shared/constant.js";
import { Line } from "./metro/line.js";
import { Char } from "./interface/char.js";
import { Colors } from "./shared/color.js";
import { Bullet } from "./metro/bullet.js";
import { Connection, Curve90 } from "./shared/connection.js";

document.addEventListener("DOMContentLoaded", setup);

function setup() {
    const metro = new Metro(CELL_WIDTH_PX / 2);

    const center = new Pos(15, 15);
    const centers = [
        new Station(metro, metro.stationsGroup, Dirs.N.toString() + "c", center.add(Pos.from(Dirs.N.unitOffset).scale(2)), Dirs.N.rotate90("clockwise")),
        new Station(metro, metro.stationsGroup, Dirs.E.toString() + "c", center.add(Pos.from(Dirs.E.unitOffset).scale(2)), Dirs.E.rotate90("clockwise")),
        new Station(metro, metro.stationsGroup, Dirs.S.toString() + "c", center.add(Pos.from(Dirs.S.unitOffset).scale(2)), Dirs.S.rotate90("clockwise")),
        new Station(metro, metro.stationsGroup, Dirs.W.toString() + "c", center.add(Pos.from(Dirs.W.unitOffset).scale(2)), Dirs.W.rotate90("clockwise")),
    ];
    centers.forEach((s, i) => {
        s.addBullet(new Bullet(s, new Char((2 * i).toString())));
        s.addBullet(new Bullet(s, new Char((2 * i + 1).toString())));
    });
    const ends = [
        new Station(metro, metro.stationsGroup, Dirs.N.toString(), center.add(Pos.from(Dirs.N.unitOffset).scale(10)).offset(+5, 0), Dirs.N.opposite),
        new Station(metro, metro.stationsGroup, Dirs.NE.toString(), center.add(Pos.from(Dirs.NE.unitOffset).scale(10)).offset(0, 0), Dirs.NE.opposite),
        new Station(metro, metro.stationsGroup, Dirs.E.toString(), center.add(Pos.from(Dirs.E.unitOffset).scale(10)).offset(0, +5), Dirs.E.opposite),
        new Station(metro, metro.stationsGroup, Dirs.SE.toString(), center.add(Pos.from(Dirs.SE.unitOffset).scale(10)).offset(0, 0), Dirs.SE.opposite),
        new Station(metro, metro.stationsGroup, Dirs.S.toString(), center.add(Pos.from(Dirs.S.unitOffset).scale(10)).offset(-5, 0), Dirs.S.opposite),
        new Station(metro, metro.stationsGroup, Dirs.SW.toString(), center.add(Pos.from(Dirs.SW.unitOffset).scale(10)).offset(0, 0), Dirs.SW.opposite),
        new Station(metro, metro.stationsGroup, Dirs.W.toString(), center.add(Pos.from(Dirs.W.unitOffset).scale(10)).offset(0, -5), Dirs.W.opposite),
        new Station(metro, metro.stationsGroup, Dirs.NW.toString(), center.add(Pos.from(Dirs.NW.unitOffset).scale(10)).offset(0, 0), Dirs.NW.opposite),
    ];
    ends.forEach((s, i) => {
        s.addBullet(new Bullet(s, new Char((i).toString())));
    });
    metro.stations.push(...centers, ...ends);

    const lines = [
        new Line(metro, metro.linesGroup, "0", Colors.red, [new Connection(centers.at(0)!, ends.at(0)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(0)!.getBullet(new Char("0"))!.pos, startDir: centers.at(0)!.dir })])]),
        new Line(metro, metro.linesGroup, "1", Colors.orange, [new Connection(centers.at(0)!, ends.at(1)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(0)!.getBullet(new Char("1"))!.pos, startDir: centers.at(0)!.dir })])]),
        new Line(metro, metro.linesGroup, "2", Colors.yellow, [new Connection(centers.at(1)!, ends.at(2)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(1)!.getBullet(new Char("2"))!.pos, startDir: centers.at(1)!.dir })])]),
        new Line(metro, metro.linesGroup, "3", Colors.lime, [new Connection(centers.at(1)!, ends.at(3)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(1)!.getBullet(new Char("3"))!.pos, startDir: centers.at(1)!.dir })])]),
        new Line(metro, metro.linesGroup, "4", Colors.green, [new Connection(centers.at(2)!, ends.at(4)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(2)!.getBullet(new Char("4"))!.pos, startDir: centers.at(2)!.dir })])]),
        new Line(metro, metro.linesGroup, "5", Colors.turquoise, [new Connection(centers.at(2)!, ends.at(5)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(2)!.getBullet(new Char("5"))!.pos, startDir: centers.at(2)!.dir })])]),
        new Line(metro, metro.linesGroup, "6", Colors.blue, [new Connection(centers.at(3)!, ends.at(6)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(3)!.getBullet(new Char("6"))!.pos, startDir: centers.at(3)!.dir })])]),
        new Line(metro, metro.linesGroup, "7", Colors.purple, [new Connection(centers.at(3)!, ends.at(7)!, [new Curve90({ turn: "clockwise", radius: 5, startPos: centers.at(3)!.getBullet(new Char("7"))!.pos, startDir: centers.at(3)!.dir })])]),
    ];
    metro.lines.push(...lines);

    metro.draw();
    metro.init();
    metro.zoom(metro.scale);
}
