import type { Bullet } from "./bullet";

export class Document {
    public bullets: Bullet[] = [];

    constructor(bullets: Bullet[]) {
        this.bullets = bullets;
    }
}
