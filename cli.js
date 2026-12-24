#!/usr/bin/env node
// What the npm scripts of lamhix/extensions run, in a checkout of it.
//
//   lamhix-store start my-extension   makes or goes on with one
//   lamhix-store build                checks them all
//   lamhix-store site [--serve]       makes the website in public/
//   lamhix-store release              sends out what is new
import { spawnSync } from "node:child_process";
import { TSC, tool } from "./tools.js";

const COMMANDS = {
  start: (...args) => run(tool("start.js"), ...args),
  build() {
    run(TSC);
    run(tool("build.js"));
  },
  site(...args) {
    COMMANDS.build();
    run(tool("examples.js"));
    run(tool("site.js"), ...args);
  },
  release: () => run(tool("release.js")),
};

function run(...args) {
  const { status } = spawnSync(process.execPath, args, { stdio: "inherit" });
  if (status !== 0) process.exit(status ?? 1);
}

const [name, ...args] = process.argv.slice(2);
if (!Object.hasOwn(COMMANDS, name ?? "")) {
  console.error(`Say what to do: ${Object.keys(COMMANDS).join(", ")}`);
  process.exit(2);
}
COMMANDS[name](...args);
