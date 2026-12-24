// Sends out what is new in lamhix/extensions: makes store.json from what is on GitHub now,
// has it signed, and pushes both. Every installed Lamhix takes it within some hours.
//
// GitHub runs it for each extension that is taken in, with the key of the store. By hand it
// takes the key of Lamhix's releases, whose password is asked for by the program that signs.
// Either way with a checkout of lamhix/lamhix beside this one.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { TSC, tool } from "./tools.js";

const LIST = "store.json";
const SIGNATURE = `${LIST}.minisig`;
const LAMHIX = "../lamhix";

// Only the program that signs gets the key.
const { LAMHIX_STORE_KEY, ...env } = process.env;

function run(program, ...args) {
  const { status, error } = spawnSync(program, args, { stdio: "inherit", env: program === "cargo" ? process.env : env });
  if (status !== 0) stop(error ? `Could not run ${program}: ${error.message}` : "Stopped there. Nothing was sent out.");
}
const git = (...args) => spawnSync("git", args, { encoding: "utf8" }).stdout.trim();
function stop(why) {
  console.error(`\n${why}`);
  process.exit(1);
}

if (!existsSync(`${LAMHIX}/tools/sign-release`)) stop("There is no checkout of lamhix/lamhix beside this one, which signs the list.");
if (git("branch", "--show-current") !== "main") stop("Go to the branch main first.");
// The list may be left from a time when the signing didn't work out.
const changed = git("status", "--porcelain").split("\n").filter((line) => line && !line.includes(LIST));
if (changed.length) stop(`These are not committed yet:\n${changed.join("\n")}`);

run("git", "pull", "--ff-only", "--quiet");
run(process.execPath, TSC);
run(process.execPath, tool("build.js"), "--store");
if (existsSync(SIGNATURE) && !git("status", "--porcelain")) {
  console.log("Everything is out already.");
  process.exit();
}
const { number } = JSON.parse(readFileSync(LIST, "utf8"));
if (!existsSync(SIGNATURE)) run("cargo", "run", "--quiet", "--manifest-path", `${LAMHIX}/Cargo.toml`, "-p", "sign-release", "--", LIST);
run("git", "add", LIST, SIGNATURE);
run("git", "commit", "--quiet", "-m", `List ${number} of the store`);
run("git", "push", "--quiet");
console.log(`\nList ${number} is out. Everyone's Lamhix takes it within six hours.`);
