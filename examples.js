// Runs extensions on the examples in their extension.toml and keeps what they answer in
// answers/<id>.json, which the website shows. Nobody writes these by hand or sends them
// along: they are always what the code here really gives.
//
//   node examples.js            all of them
//   node examples.js weather    only this one
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { parse } from "smol-toml";
import { tool } from "./tools.js";

const read = (file) => readFileSync(file, "utf8");
const cut = (text, most) => (text && text.length > most ? `${text.slice(0, most).trimEnd()}…` : text);

const only = process.argv.slice(2);
mkdirSync("answers", { recursive: true });
let left = await keepAll(only.length ? only : readdirSync("extensions"));
if (left.length && !only.length) {
  // Some services want a pause when they are asked a lot.
  console.error(`Trying ${left.join(", ")} again in a minute`);
  await new Promise((done) => setTimeout(done, 60_000));
  left = await keepAll(left);
}
if (left.length) process.exitCode = 1;

/** Those that gave no answer to show. */
async function keepAll(ids) {
  const waiting = [...ids];
  const without = [];
  // Not all at once: they ask services on the internet.
  const work = async () => {
    while (waiting.length) {
      const id = waiting.shift();
      if (!(await keep(id))) without.push(id);
    }
  };
  await Promise.all([work(), work(), work(), work()]);
  return without;
}

async function keep(id) {
  const file = `answers/${id}.json`;
  const { version, examples: queries, sites = [] } = parse(read(`extensions/${id}/extension.toml`));
  try {
    // What it would have remembered, for one that shows little without it.
    const saved = existsSync(`extensions/${id}/saved.json`) ? JSON.parse(read(`extensions/${id}/saved.json`)) : {};
    const examples = await run({ code: read(`dist/${id}/main.js`), queries, saved, sites });
    for (const { query, rows, wrong } of examples) {
      if (wrong) throw new Error(`“${query}” went wrong: ${wrong}`);
      if (!Array.isArray(rows) || !rows.length) throw new Error(`“${query}” gives no rows, so it is no good example`);
      const text = (value) => value === undefined || typeof value === "string";
      if (!rows.every((row) => row?.title && [row.title, row.subtitle, row.icon].every(text))) throw new Error(`“${query}” gives a row that is not as in lamhix.d.ts`);
    }
    writeFileSync(file, `${JSON.stringify({ version, examples: examples.map(tidy) }, null, 1)}\n`);
    console.log(`${id}: ${examples.map(({ query, rows }) => `“${query}” gives ${rows.length}`).join(", ")}`);
    return true;
  } catch (err) {
    // Its whole code is in there as the name of its file.
    console.error(`${id}: ${err.message.replace(/data:text\/javascript;base64,[\w+/=]+/g, "main.js")}`);
    // A service may be away for a while: then what the same version answered before will do.
    const before = existsSync(file) ? JSON.parse(read(file)) : undefined;
    const same = before?.version === version && JSON.stringify(before.examples.map(({ query }) => query)) === JSON.stringify(queries);
    if (!only.length && same) console.error(`${id}: showing what it answered before`);
    return !only.length && same;
  }
}

/** Only what the website shows of a row. */
function tidy({ query, rows }) {
  const shown = rows.slice(0, 6).map(({ title, subtitle, icon, action }) => ({
    title: cut(title, 80),
    subtitle: cut(subtitle, 110),
    icon,
    // What Enter does. Without one it copies the title.
    enter: action && action.type !== "copy" ? action.type : undefined,
  }));
  return { query, rows: shown };
}

function run(task) {
  const answer = tool("answer.js");
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, ["--permission", `--allow-fs-read=${answer}`, "--max-old-space-size=128", answer], {
      // Windows needs this one to reach the internet.
      env: process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {},
      timeout: 60_000,
      killSignal: "SIGKILL",
    });
    let out = "";
    let err = "";
    child.stdout.setEncoding("utf8").on("data", (text) => (out += text));
    child.stderr.setEncoding("utf8").on("data", (text) => (err += text));
    child.on("error", fail);
    child.on("close", (_, signal) => {
      try {
        done(JSON.parse(out));
      } catch {
        fail(new Error(signal === "SIGKILL" ? "it took more than a minute and was stopped" : err.trim() || "it gave no answer"));
      }
    });
    child.stdin.on("error", () => {});
    child.stdin.end(JSON.stringify(task));
  });
}
