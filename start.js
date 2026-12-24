// Makes an extension, or goes on with one: puts it in your Lamhix and shows its page, and
// does both again whenever you save.
//
//   npm start my-extension
//   npm start my-extension once    only once, and then it ends
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, watch, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { CATEGORIES } from "./categories.js";
import { TSC, tool } from "./tools.js";

const id = process.argv[2] ?? "";
if (!/^[a-z][a-z0-9-]{1,39}$/.test(id)) {
  console.error("Say which one, in small letters, digits and -: npm start my-extension");
  process.exit(1);
}
const dir = `extensions/${id}`;
// Also when the folder was made by hand and is still empty.
if (!existsSync(dir) || !readdirSync(dir).length) make();

let busy = false;
let again = false;
let page;
const once = process.argv[3] === "once";
const fine = await go();
if (once) process.exit(fine ? 0 : 1);
// Saving is often more than one change.
let soon;
watch(dir, (_, name) => {
  if (name === "example.json") return;
  clearTimeout(soon);
  soon = setTimeout(go, 300);
});
process.on("exit", () => page?.kill());
process.on("SIGINT", () => process.exit());

async function go() {
  if (busy) return void (again = true);
  busy = true;
  let fine;
  do {
    again = false;
    fine =
      (await node(TSC)) &&
      (await node(tool("build.js"), "--making")) &&
      install() &&
      (await node(tool("examples.js"), id)) &&
      (await node(tool("site.js")));
    if (fine && !page && !once) page = spawn(process.execPath, [tool("site.js"), "--only-serve"], { stdio: ["ignore", "ignore", "inherit"] });
    if (!once) console.log(fine ? `Its page: http://localhost:4600/${id}.html\n` : "Not yet.\n");
  } while (again);
  busy = false;
  if (!once) console.log(`Change ${dir} and save, and it is all done again. Ctrl+C stops`);
  return fine;
}

function node(...args) {
  return new Promise((done) => {
    const child = spawn(process.execPath, args, { stdio: "inherit" });
    // An extension that never answers must not hold this up.
    const late = setTimeout(() => {
      console.error(`${args[0]} took more than a minute and was stopped`);
      child.kill();
    }, 60_000);
    child.on("exit", (code) => {
      clearTimeout(late);
      done(code === 0);
    });
  });
}

function make() {
  const name = id.split("-").map((word) => word[0]?.toUpperCase() + word.slice(1)).join(" ");
  const git = spawnSync("git", ["config", "user.name"], { encoding: "utf8" }).stdout?.trim();
  // The fork this is a clone of is theirs.
  const origin = spawnSync("git", ["remote", "get-url", "origin"], { encoding: "utf8" }).stdout ?? "";
  const [, account = "lamhix"] = /github\.com[:/]([\w-]+)\//.exec(origin) ?? [];
  mkdirSync(dir, { recursive: true });
  writeFileSync(
    `${dir}/extension.toml`,
    `name = ${JSON.stringify(name)}
description = "What it does, in a few words"
# You type this and a space.
keyword = "${id}"
# Where it is in the store: ${Object.keys(CATEGORIES).join(", ")}.
category = ""
# Or draw one: an icon.svg beside this file goes before the emoji.
icon = "✨"
author = ${JSON.stringify(git || "Your name")}
# Who wrote it, by their names on GitHub. The website shows their pictures.
contributors = [${account === "lamhix" ? "" : JSON.stringify(account)}]
# One more with every change, once it is in the store.
version = 1
main = "main.js"
# Searches that show what it does. The pictures on its page are drawn from them.
examples = ["hello"]
# The sites it asks, if any. It can reach no others.
# sites = ["api.example.com"]
# How long to wait for a pause in typing before it is asked. Good for one with sites.
# delay_ms = 300
`,
  );
  writeFileSync(
    `${dir}/main.ts`,
    `// Called as you type, with what comes after the keyword. The rows it returns are shown,
// and Enter on one copies its title. What else a row can do is in docs/extensions.md of Lamhix.
export const search: Lamhix.Search = (typed) => [
  { title: typed.toUpperCase(), subtitle: "In capitals" },
  { title: [...typed].reverse().join(""), subtitle: "Backwards" },
];
`,
  );
  console.log(`Made ${dir}`);
}

/** Into the Lamhix on this computer, which takes changes by itself. */
function install() {
  const settings =
    process.platform === "win32"
      ? process.env.APPDATA
      : process.platform === "darwin"
        ? join(homedir(), "Library/Application Support")
        : process.env.XDG_CONFIG_HOME || join(homedir(), ".config");
  const lamhix = join(settings, "lamhix");
  const to = join(lamhix, "extensions", id);
  if (!existsSync(lamhix)) {
    console.log("Lamhix has not run on this computer yet, so there is only the page");
  } else if (existsSync(join(to, ".from-store"))) {
    console.log("You have it from the store. To try this one in Lamhix, remove that one there first");
  } else {
    mkdirSync(to, { recursive: true });
    rmSync(join(to, "icon.svg"), { force: true });
    // Written anew, not copied: Lamhix looks at when they changed.
    for (const name of readdirSync(`dist/${id}`)) writeFileSync(join(to, name), readFileSync(`dist/${id}/${name}`));
    const [, keyword] = /^keyword\s*=\s*["'](.*)["']/m.exec(readFileSync(`${dir}/extension.toml`, "utf8")) ?? [];
    console.log(`It is in Lamhix: type ${keyword} and a space`);
  }
  return true;
}
