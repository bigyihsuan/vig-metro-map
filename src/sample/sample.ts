import type { MapDocument } from "../model/document";
import { parseDocument } from "../model/documentJson";
// import queens from "./ind queens.json?raw";
import nyc from "./nyc.json?raw";

/**
 * The map the app opens with. Samples are exported maps: to use another, export
 * it from the app into this folder and import it here.
 */
export const SAMPLE_DOCUMENT: MapDocument = parseDocument(nyc);
