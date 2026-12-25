/**
 * A mapping of a symbol to its line color.
 */
type Service = {
    /**
     * Symbol of the bullet of this service.
     */
    symbol: string;
    /**
     * Hex code of the service's color.
     */
    color: string;
    /**
     * The full name of the service. Optional.
     */
    name?: string;
};

export type { Service };

export function createService(symbol: string, color: string, name: string = ""): Service {
    return { symbol, color, name };
}
