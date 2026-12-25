import { createContext, useContext } from "react";

/**
 * True while drawing an exported image: no hit areas, handles, terminals or
 * tooltips, and math as plain groups that every SVG consumer understands.
 */
export const PrintContext = createContext(false);
export const usePrint = () => useContext(PrintContext);
