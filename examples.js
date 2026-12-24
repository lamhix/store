// Runs extensions on the searches in their example.json and keeps the rows they answer
// with: the pictures on the store's website are drawn from them.
//
//   npm run examples -- weather
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";

const asked = process.argv.slice(2);
const cut = (text, most) => (text && text.length > most ? `${text.slice(0, most).trimEnd()}…` : text);

// Services see the name Lamhix gives them.
const plainFetch = globalThis.fetch;
globalThis.fetch = (url, options = {}) =>
  plainFetch(url, { ...options, headers: { "User-Agent": "lamhix", ...options.headers } });

for (const id of asked.length ? asked : readdirSync("extensions")) {
  const file = `extensions/${id}/example.json`;
  if (!existsSync(file)) {
    console.error(`${id}: write ${file} first, such as [{ "query": "amman" }]`);
    process.exitCode = 1;
    continue;
  }
  const examples = JSON.parse(readFileSync(file, "utf8"));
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
    const rows = (await search(example.query)) ?? [];
    example.rows = rows.slice(0, 6).map(({ title, subtitle, icon }) => ({
      title: cut(title, 80),
      subtitle: cut(subtitle, 110),
      icon,
    }));
    console.log(`${id}: “${example.query}” gives ${rows.length} rows`);
  }
  writeFileSync(file, `${JSON.stringify(examples, null, 2)}\n`);
}
