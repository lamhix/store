// Checks every extension and makes it as Lamhix runs it, in dist/<id>.
//
// With --store it also writes store.json, the list that Lamhix's store shows, with the
// files of every extension in it. It is made from the sources here and nothing else, so
// what was reviewed is what people get. Lamhix takes it only with a signature.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { build } from "esbuild";
import { parse } from "smol-toml";
import { wrongWith } from "./icon.js";

/** Made by the people who make Lamhix. Only these may say so. */
const OFFICIAL = ["crates", "dictionary", "github", "mdn", "notes", "npm", "prayer", "quran", "tldr", "weather", "wikipedia"];

const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const problems = [];
const extensions = [];
/** Lamhix takes قران for قرآن and مكتبه for مكتبة, so one of them is enough. */
const sameWord = (word) =>
  String(word).trim().toLowerCase().replace(/[\u0640\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه");
/** Which extension has a keyword already. */
const words = new Map();

rmSync("dist", { recursive: true, force: true });
for (const id of readdirSync("extensions").sort()) {
  const problem = (text) => problems.push(`${id}: ${text}`);
  const dir = `extensions/${id}`;
  if (!/^[a-z][a-z0-9-]{1,39}$/.test(id) || ["index", "add", "mark"].includes(id)) problem("the folder's name must be small letters, digits and -");
  if (!existsSync(`${dir}/extension.toml`)) {
    problem("has no extension.toml");
    continue;
  }
  const manifest = read(`${dir}/extension.toml`);
  let about;
  try {
    about = parse(manifest);
  } catch (err) {
    problem(`extension.toml: ${err.message}`);
    continue;
  }
  for (const key of ["name", "description", "author", "keyword"]) {
    if (typeof about[key] !== "string" || !about[key].trim()) problem(`needs ${key} in extension.toml`);
  }
  const icon = existsSync(`${dir}/icon.svg`) ? read(`${dir}/icon.svg`) : undefined;
  const wrong = icon !== undefined && wrongWith(icon);
  if (wrong) problem(`icon.svg ${wrong}`);
  if (icon === undefined && !(typeof about.icon === "string" && about.icon.trim())) problem("needs an icon.svg, or an emoji as icon in extension.toml");
  if (about.description?.length > 69 || about.description?.endsWith(".")) {
    problem("description must be shorter than 70 letters, without a full stop");
  }
  // Also not as "Lаmhix", with a letter that only looks right.
  const plain = String(about.author).normalize("NFKC").toLowerCase();
  if (OFFICIAL.includes(id) !== (about.author === "Lamhix")) problem("only an official one is by Lamhix");
  else if (!OFFICIAL.includes(id) && (/lamhix|official/.test(plain) || /\p{Script=Latin}.*[\p{Script=Cyrillic}\p{Script=Greek}]|[\p{Script=Cyrillic}\p{Script=Greek}].*\p{Script=Latin}/u.test(plain))) {
    problem("author must not be mistaken for Lamhix");
  }
  const people = about.contributors;
  const nobody = !people?.length && !process.argv.includes("--making");
  if (!Array.isArray(people) || nobody || people.some((name) => typeof name !== "string" || !/^[a-z\d](?:-?[a-z\d]){0,38}$/i.test(name))) {
    problem('needs contributors in extension.toml: the GitHub names of who wrote it, such as ["your-name"]');
  }
  if (about.author === "Your name") problem("author is still Your name");
  if (about.author?.length > 30) problem("author must be shorter than 31 letters");
  if (!Number.isInteger(about.version) || about.version < 1) problem("needs version, a number from 1 up");
  if (about.main !== "main.js") problem('needs main = "main.js", also when it is written in TypeScript');
  if (about.run) problem("run is only for programs of your own");
  for (const site of about.sites ?? []) {
    if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(site)) problem(`${site} in sites is not the name of a site`);
  }
  for (const word of [about.keyword, ...(about.also ?? [])].map(sameWord)) {
    if (words.has(word)) problem(`${words.get(word)} already uses the word "${word}"`);
    words.set(word, id);
  }

  const source = ["main.ts", "main.js"].map((name) => `${dir}/${name}`).filter((file) => existsSync(file));
  if (source.length !== 1) {
    problem("needs one main.ts or main.js");
    continue;
  }
  if (!Array.isArray(about.examples) || !about.examples.length || about.examples.some((query) => typeof query !== "string")) {
    problem('needs examples in extension.toml, such as ["amman", "tokyo"]: searches that show what it does');
  } else if (!process.argv.includes("--making")) {
    const shown = existsSync(`${dir}/example.json`) ? JSON.parse(read(`${dir}/example.json`)) : [];
    const same = shown.length === about.examples.length && shown.every(({ query, rows }, i) => query === about.examples[i] && rows?.length);
    if (!same) problem(`its examples have no answers yet: npm start ${id}`);
  }
  const { outputFiles } = await build({
    entryPoints: source,
    bundle: true,
    format: "esm",
    target: "es2023",
    charset: "utf8",
    write: false,
  });
  const files = { "main.js": outputFiles[0].text, "extension.toml": manifest, ...(icon && { "icon.svg": icon }) };
  mkdirSync(`dist/${id}`, { recursive: true });
  for (const [name, text] of Object.entries(files)) writeFileSync(`dist/${id}/${name}`, text);
  extensions.push({ id, about, version: about.version, files });
}

if (process.argv.includes("--store") && !problems.length) {
  store();
  table();
}
if (problems.length) {
  for (const problem of problems) console.error(problem);
  process.exit(1);
}
console.log(`${extensions.length} extensions are fine`);

/** The list in the README. */
function table() {
  const row = ({ id, about }) => `| [${about.name}](extensions/${id}) | \`${about.keyword}\` | ${about.description} | ${about.author} |`;
  const rows = extensions.map(row).sort((a, b) => a.localeCompare(b));
  const text = ["| Extension | Type | What it does | By |", "| --- | --- | --- | --- |", ...rows].join("\n");
  writeFileSync("README.md", read("README.md").replace(/^\| Extension \|[^]*?(?=\n\n)/m, () => text));
}

function store() {
  const old = existsSync("store.json") ? JSON.parse(read("store.json")) : { number: 0, extensions: [] };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const list = extensions.map(({ id, files }) => ({ id, files }));
  if (same(list, old.extensions)) return console.log("store.json has all of it already");
  for (const { id, version, files } of extensions) {
    const before = old.extensions.find((extension) => extension.id === id);
    if (!before || same(before.files, files)) continue;
    const was = parse(before.files["extension.toml"]).version;
    if (version <= was) problems.push(`${id}: it changed, so its version must be more than ${was}`);
  }
  if (problems.length) return;
  // Lamhix never goes back to a list with a smaller number.
  const number = old.number + 1;
  writeFileSync("store.json", `${JSON.stringify({ number, extensions: list }, null, 1)}\n`);
  rmSync("store.json.minisig", { force: true });
  console.log(`made store.json, number ${number}. It has to be signed`);
}
