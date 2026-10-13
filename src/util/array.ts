export function pairwise<T>(arr: T[]): (readonly [T, T])[] {
    if (arr.length === 0) {
        return [];
    } else if (arr.length === 1) {
        return [[arr.at(0)!, arr.at(0)!]];
    }

    const a: (readonly [T, T])[] = [];

    for (let i = 0; i < arr.length - 1; i++) {
        a.push([arr.at(i)!, arr.at(i + 1)!]);
    }

    return a;
}
