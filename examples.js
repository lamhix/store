// Runs extensions on the searches in their example.json and keeps the rows they answer
// with: the pictures on the store's website are drawn from them.
// `npm start` runs it.
//
//   node examples.js weather
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { parse } from "smol-toml";

const cut = (text, most) => (text && text.length > most ? `${text.slice(0, most).trimEnd()}…` : text);

// Services see the name Lamhix gives them.
const plainFetch = globalThis.fetch;
globalThis.fetch = (url, options = {}) =>
  plainFetch(url, { ...options, headers: { "User-Agent": "lamhix", ...options.headers } });

for (const id of process.argv.slice(2)) {
  const file = `extensions/${id}/example.json`;
  const before = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
  const { examples: queries } = parse(readFileSync(`extensions/${id}/extension.toml`, "utf8"));
  // `storage` is what the extension had saved, written there by hand for one that needs it.
  const examples = queries.map((query) => before.find((example) => example.query === query) ?? { query });
  const { search } = await import(pathToFileURL(resolve(`dist/${id}/main.js`)));
  for (const example of examples) {
    const kept = structuredClone(example.storage ?? {});
    globalThis.lamhix = {
      storage: {
        get: (key) => structuredClone(kept[key]),
        set: (key, value) => void (kept[key] = value),
        remove: (key) => void delete kept[key],
        keys: () => Object.keys(kept),
      },
    };
    let rows;
    try {
      rows = (await search(example.query)) ?? [];
    } catch (err) {
      console.error(`${id}: “${example.query}” went wrong: ${err?.stack ?? err}`);
      process.exitCode = 1;
      continue;
    }
    if (!rows.length) {
      console.error(`${id}: “${example.query}” gives no rows, so it is no good example`);
      process.exitCode = 1;
    }
    example.rows = rows.slice(0, 6).map(({ title, subtitle, icon, action }) => ({
      title: cut(title, 80),
      subtitle: cut(subtitle, 110),
      icon,
      // What Enter does. Without one it copies the title.
      enter: action && action.type !== "copy" ? action.type : undefined,
    }));
    console.log(`${id}: “${example.query}” gives ${rows.length} rows`);
  }
  writeFileSync(file, `${JSON.stringify(examples, null, 2)}\n`);
}
