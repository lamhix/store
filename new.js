// Starts a new extension, and puts one in your Lamhix to try it.
//
//   npm run new -- my-extension
//   npm run try -- my-extension
import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const [what, id = ""] = process.argv.slice(2);
const stop = (why) => {
  console.error(why);
  process.exit(1);
};
if (!/^[a-z][a-z0-9-]{1,39}$/.test(id)) stop(`Say which one, in small letters, digits and -: npm run ${what} -- my-extension`);
if (what === "new") start();
else install();

function start() {
  const dir = `extensions/${id}`;
  if (existsSync(dir)) stop(`There is a ${dir} already`);
  const name = id.split("-").map((word) => word[0]?.toUpperCase() + word.slice(1)).join(" ");
  mkdirSync(dir);
  writeFileSync(
    `${dir}/extension.toml`,
    `name = "${name}"
description = "What it does, in a few words"
# You type this and a space.
keyword = "${id}"
icon = "✨"
author = "Your name"
# One more with every change.
version = 1
main = "main.js"
# The sites it asks, if any. It can reach no others.
# sites = ["api.example.com"]
# How long to wait for a pause in typing before it is asked. Good for one with sites.
# delay_ms = 300
`,
  );
  writeFileSync(
    `${dir}/main.ts`,
    `// Called as you type, with what comes after the keyword. The rows it returns are shown.
export const search: Lamhix.Search = async (query) => {
  const text = query.trim();
  if (!text) return [{ title: "Type something", action: { type: "run", id: "stay" } }];
  return [
    {
      title: [...text].reverse().join(""),
      subtitle: "Backwards. Enter copies it",
      action: { type: "copy", text: [...text].reverse().join("") },
    },
  ];
};

// Called when Enter is pressed on a row whose action is { type: "run" }.
export const action: Lamhix.Act = (_id, query) => search(query);
`,
  );
  writeFileSync(`${dir}/example.json`, '[{ "query": "hello" }]\n');
  console.log(`Made ${dir}. Change it, then: npm run try -- ${id}`);
}

function install() {
  if (!existsSync(`dist/${id}`)) stop(`There is no extensions/${id}`);
  const settings =
    process.platform === "win32"
      ? process.env.APPDATA
      : process.platform === "darwin"
        ? join(homedir(), "Library/Application Support")
        : process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  const lamhix = join(settings, "lamhix");
  if (!existsSync(lamhix)) stop(`Lamhix has not run here yet: there is no ${lamhix}`);
  const dir = join(lamhix, "extensions", id);
  if (existsSync(join(dir, ".from-store"))) stop("You have it from the store. Remove that one first: type store in Lamhix");
  mkdirSync(dir, { recursive: true });
  for (const name of readdirSync(`dist/${id}`)) cpSync(`dist/${id}/${name}`, join(dir, name));
  console.log(`It is in ${dir}. Open Lamhix and type its keyword and a space`);
}
