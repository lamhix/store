import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

/** A file of this package. Everything else is looked for where it is run: in a checkout of lamhix/extensions. */
export const tool = (name) => fileURLToPath(new URL(name, import.meta.url));

export const TSC = createRequire(import.meta.url).resolve("typescript/bin/tsc");
