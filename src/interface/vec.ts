export interface Vectorish<T extends Vectorish<T>> {
    add(v: T): T;
    sub(v: T): T;
    scale(s: number): T;
}
