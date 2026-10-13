// see https://stackoverflow.com/a/77736636/8143168
type OnlyFirstChar<S extends string> = S extends `${infer $TFirstChar}${string}` ? $TFirstChar : string;
export type SingleChar<S extends string> = S extends S & OnlyFirstChar<S>
    ? S & OnlyFirstChar<S>
    : string & { length: 1 };
export type Rune = SingleChar<string>;

export function toRune(s: string): Rune {
    return [...new Intl.Segmenter().segment(s)][0].segment;
}
