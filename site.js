// Makes the store's website in public/: a page with all extensions, and one for each. No
// server and nothing from elsewhere, only files: also the pictures of who made them, which
// are taken from GitHub here, so that a visitor's browser asks nobody but this site. With --serve it shows it on this computer.
// With --only-serve it makes nothing and shows what is there.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { parse } from "smol-toml";
import { CATEGORIES } from "./categories.js";
import { tool } from "./tools.js";

const LAMHIX = "https://github.com/lamhix/lamhix";
const SOURCE = "https://github.com/lamhix/extensions";
/** Lamhix's own website, where it is downloaded. LAMHIX_SITE says another, to try both on one computer. */
const HOME = process.env.LAMHIX_SITE ?? "https://lamhix.com";
const DOWNLOAD = `${HOME}/#download`;

const esc = (text) => String(text ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const code = (text) => `<code dir="auto">${esc(text)}</code>`;
const read = (file) => readFileSync(file, "utf8");

const extensions = readdirSync("extensions")
  .map((id) => ({
    id,
    also: [],
    sites: [],
    picture: existsSync(`extensions/${id}/icon.svg`),
    ...parse(read(`extensions/${id}/extension.toml`)),
    // What examples.js has kept. While one is being made, the others may not have any.
    examples: existsSync(`answers/${id}.json`) ? JSON.parse(read(`answers/${id}.json`)).examples : [],
  }))
  .sort((a, b) => a.name.localeCompare(b.name));
/** Everyone who wrote one, by their names on GitHub. */
const people = [...new Set(extensions.flatMap((extension) => extension.contributors ?? []))];
const face = (name) => `${name.toLowerCase()}.png`;
/** The colour behind its picture, the same on both pages. */
const colour = (extension) => `c${extensions.indexOf(extension) % 4}`;

const LENS =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8"/></svg>';

/** Who made it: a mark for those by Lamhix itself, a name for the others. */
const maker = ({ author }) =>
  author === "Lamhix"
    ? '<span class="official" title="Made by the people who make Lamhix"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="8" fill="currentColor"/><path d="m4.6 8.3 2.3 2.3 4.5-4.9" fill="none" stroke="#12140d" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>Official</span>'
    : `<span class="by">by <bdi>${esc(author)}</bdi></span>`;

/** Its icon, or the emoji of a row. A picture is an <img>, in which nothing can run. */
const ico = ({ id, picture, icon }, emoji) =>
  emoji || !picture
    ? `<span class="ico" aria-hidden="true">${esc(emoji ?? icon)}</span>`
    : `<img class="ico" src="${id}.svg" alt="">`;

/** Who wrote it, and the way to its code. */
function credits({ id, name, contributors = [] }) {
  const wrote = contributors.map(
    (person) =>
      `<a class="person" href="https://github.com/${person}"><img src="${face(person)}" alt="" width="28" height="28">${esc(person)}</a>`,
  );
  const links = [
    `<a href="${SOURCE}/tree/main/extensions/${id}">Source code</a>`,
    `<a href="${SOURCE}/commits/main/extensions/${id}">What changed</a>`,
    `<a href="${SOURCE}/issues/new?title=${encodeURIComponent(`${name}: `)}">Report a problem</a>`,
  ];
  return `<div class="credits"><div class="people">${wrote.join("")}</div><nav aria-label="Code">${links.join("")}</nav></div>`;
}

/** Lamhix's window with what the extension answers to an example. */
function app(extension, { query, rows = [] }, attributes = "") {
  const row = (row) =>
    `<div class="row">${ico(extension, row.icon)}<span class="t"><b dir="auto">${esc(row.title)}</b>${row.subtitle ? `<small dir="auto">${esc(row.subtitle)}</small>` : ""}</span></div>`;
  return `<div class="app"${attributes}><div class="bar">${LENS}<span dir="auto">${esc(`${extension.keyword} ${query}`)}</span></div><div class="rows">${rows.map(row).join("")}</div></div>`;
}

function page({ title, description, body }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta name="theme-color" content="#c3cd9e">
<link rel="icon" href="mark.svg" type="image/svg+xml">
<link rel="stylesheet" href="style.css">
<script src="store.js" defer></script>
</head>
<body>
<header><div class="in">
  <a class="brand" href="index.html"><svg viewBox="2 13 60 38" aria-hidden="true"><circle cx="9" cy="32" r="6" fill="#7d8a50"/><circle cx="21" cy="32" r="10" fill="#4f5a2b"/><circle cx="42" cy="32" r="18" fill="#171a0f"/></svg>Lamhix <span>Extensions</span></a>
  <nav><a class="far" href="add.html">Add yours</a><a class="far" href="${SOURCE}">GitHub</a><a href="${DOWNLOAD}">Get Lamhix</a></nav>
</div></header>
<main>
${body}
</main>
<footer><div class="in"><div>Free software under the GPL-3.0.</div><nav><a href="${HOME}">Lamhix</a><a href="${SOURCE}">Extensions on GitHub</a><a href="${SOURCE}/issues">Report a problem</a></nav></div></footer>
</body>
</html>
`;
}

/** The few at the top of the first page, as package.json of the checkout names them. */
const { featured = [] } = JSON.parse(read("package.json"));
const one = (id) => extensions.find((extension) => extension.id === id);
/** Each category that has any. One that is still being made may not have chosen yet. */
const grouped = Object.entries(CATEGORIES)
  .map(([key, name]) => [name, extensions.filter(({ category }) => (category || "other") === key)])
  .filter(([, all]) => all.length);

/** Who made it, with their picture when it is not from Lamhix itself. */
const by = (extension) =>
  extension.author === "Lamhix" || !extension.contributors?.length
    ? maker(extension)
    : `<span class="by"><img src="${face(extension.contributors[0])}" alt="" width="20" height="20" loading="lazy"><bdi>${esc(extension.author)}</bdi></span>`;

function card(extension) {
  const { id, name, description, keyword, also, author, contributors = [] } = extension;
  const words = [id, name, description, keyword, author, ...contributors, ...also].join(" ");
  return `<li class="card" data-words="${esc(words)}">${ico(extension)}<div><h3><a href="${id}.html">${esc(name)}</a></h3><p>${esc(description)}</p>${by(extension)}</div><span class="get" aria-hidden="true">Get</span></li>`;
}

/** The first of the featured has its answer beside it, the others only their icon. */
function star(extension, at) {
  const { id, name, description, examples } = extension;
  const example = examples.find(({ query, rows }) => query && rows.length > 2) ?? examples[0];
  return `<li class="star s${at}"><div class="say">${ico(extension)}<h3><a href="${id}.html">${esc(name)}</a></h3><p>${esc(description)}</p><span class="get" aria-hidden="true">Get</span></div>${at || !example ? "" : `<div class="shot" aria-hidden="true">${app(extension, example)}</div>`}</li>`;
}

const index = page({
  title: "Extensions for Lamhix",
  description: "Small tools that answer inside Lamhix as you type. Each says which sites it goes to, and none can read your files.",
  body: `<div class="top"><div class="in">
  <div class="words"><h1>Teach Lamhix something new.</h1><p>Extensions are small, free additions that answer in Lamhix as you type, made by anyone who missed one. None can read your files.</p></div>
  <label class="find">${LENS}<input id="find" type="search" autocomplete="off" spellcheck="false" placeholder="Search ${extensions.length} extensions" aria-label="Search extensions"></label>
</div></div>
<div class="band"><div class="in">
  ${grouped.length > 1 ? `<div class="tabs" role="group" aria-label="Show"><button type="button" aria-pressed="true" data-group="">All</button>${grouped.map(([name, all]) => `<button type="button" aria-pressed="false" data-group="${esc(name)}">${esc(name)} <small>${all.length}</small></button>`).join("")}</div>` : ""}
  <ul class="stars">${featured.map(one).filter(Boolean).slice(0, 3).map(star).join("")}</ul>
  <div class="groups">
${grouped
  .map(
    ([name, all]) => `  <section class="group" data-group="${esc(name)}"><div class="head"><h2>${esc(name)}</h2>${all.length > 6 ? `<button type="button" class="more" data-group="${esc(name)}">See all ${all.length}</button>` : ""}</div>
  <ul class="cards">
${all.map(card).join("\n")}
  </ul></section>`,
  )
  .join("\n")}
  </div>
  <p class="none" role="status" hidden>Nothing like that yet. <a href="add.html">Make it</a>?</p>
</div></div>
<section class="make"><div class="in"><div>${people.length > 3 ? `<div class="faces">${people.slice(0, 24).map((name) => `<a href="https://github.com/${name}" title="${esc(name)}"><img src="${face(name)}" alt="${esc(name)}" width="48" height="48" loading="lazy"></a>`).join("")}</div>` : ""}<h2>${people.length > 3 ? `${people.length} people made these. Be the next.` : "Missing something? Make it."}</h2><p>Write one file of TypeScript, or say what it should do and let your AI write it. Once it has been read, it is here for everyone, under your name.</p></div><a class="btn" href="add.html">Add yours</a></div></section>`,
});

/** What Enter does, and what is said once it has. */
const ENTER = { copy: ["Copy", "Copied"], paste: ["Paste", "Pasted"], open: ["Open", "Opened"], run: ["Choose", "Done"] };

/** The window for one example, which store.js plays as if somebody typed it. */
function scene(extension, { query, rows }, at) {
  const row = ({ title, subtitle, icon, enter = "copy" }, i) =>
    `<div class="row${i ? "" : " on"}" data-enter="${ENTER[enter][0]}" data-done="${ENTER[enter][1]}">${ico(extension, icon)}<span class="t"><b dir="auto">${esc(title)}</b>${subtitle ? `<small dir="auto">${esc(subtitle)}</small>` : ""}</span></div>`;
  return `<div class="app"${at ? " hidden" : ""}><div class="bar">${LENS}<span dir="auto">${esc(`${extension.keyword} ${query}`)}</span></div><div class="rows">${rows.map(row).join("")}</div><div class="foot"><span>${esc(extension.name)}</span><span class="keys"><b>${ENTER[rows[0]?.enter ?? "copy"][0]}</b> <kbd>Enter</kbd></span></div></div>`;
}

function details(extension) {
  const { id, name, description, keyword, also, sites, author, version, examples, category } = extension;
  const chips = examples.map(
    ({ query }, i) => `<button type="button" class="chip" dir="auto" aria-pressed="${i === 0}">${esc(`${keyword} ${query}`.trim())}</button>`,
  );
  const words = also.map(code);
  const [group, all] = grouped.find(([, all]) => all.includes(extension));
  const others = all.filter((other) => other !== extension).slice(0, 3);
  return page({
    title: `${name} for Lamhix`,
    description: `${description}. An extension for the Lamhix launcher.`,
    body: `<div class="one"><div class="in">
  <a class="back" href="index.html">← All extensions</a>
  <div class="title">${ico(extension)}<div><h1>${esc(name)}${maker(extension)}</h1><p>${esc(description)}</p></div>
  <div class="take"><a class="btn" id="install" href="lamhix://store/${id}">Install</a><p class="said" role="status"><span>Opens Lamhix.</span> <a href="${DOWNLOAD}">Get Lamhix</a></p></div></div>
  ${examples.length ? `<div class="stage demo ${colour(extension)}" role="group" aria-label="What it answers">${examples.map((example, i) => scene(extension, example, i)).join("")}<button type="button" class="play" hidden><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path class="go" d="M8 5.2v13.6a1 1 0 0 0 1.5.86l11-6.8a1 1 0 0 0 0-1.72l-11-6.8A1 1 0 0 0 8 5.2Z"/><path class="stop" d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z"/></svg></button></div>
  <div class="chips" role="group" aria-label="Examples">${chips.join("")}</div>` : ""}
  <div class="facts">
    <section><h2>Type</h2><p class="big">${code(keyword)} and a space</p>${words.length ? `<p>or ${words.slice(0, 6).join(" ")}</p>${words.length > 6 ? `<details><summary>${words.length - 6} more words</summary><p>${words.slice(6).join(" ")}</p></details>` : ""}` : ""}</section>
    <section><h2>Goes online to</h2><p class="big">${sites.map(esc).join("<br>") || "Nowhere"}</p><p>${sites.length ? "And no other site." : "It works without a connection."} It can’t read your files or start programs.</p></section>
    <section><h2>Made by</h2>${credits(extension)}<p>${author === "Lamhix" ? "The people who make Lamhix." : `<bdi>${esc(author)}</bdi>. Somebody at Lamhix has read all of its code.`} Version ${esc(version)}.</p></section>
  </div>
  ${others.length ? `<section class="group"><div class="head"><h2>More in ${esc(group)}</h2><a class="more" href="index.html#${esc(category || "other")}">See all ${all.length}</a></div><ul class="cards">${others.map(card).join("")}</ul></section>` : ""}
</div></div>`,
  });
}

const add = page({
  title: "Add your extension to Lamhix",
  description: "How to write an extension for Lamhix, try it, and send it to the store.",
  body: `<div class="one"><div class="in">
  <a class="back" href="index.html">← All extensions</a>
  <div class="title"><div><h1>Add your extension</h1><p>A few lines of code become a search in everyone’s Lamhix.</p></div></div>
  <fieldset class="ways"><legend>How do you want to make it?</legend>
    <label><input type="radio" name="way" id="by-self" checked><b>Write it yourself</b><span>Four steps, in TypeScript or JavaScript</span></label>
    <label><input type="radio" name="way" id="by-ai"><b>Let your AI make it</b><span>Say what it should do, and try what comes out</span></label>
  </fieldset>
  <section class="way self" aria-label="Write it yourself">
  <div class="sample">
    <figure><figcaption>These lines…</figcaption><pre>export const search = (typed) =&gt; [
  { title: typed.toUpperCase(),
    subtitle: "In capitals" },
  { title: typed.length + " letters",
    subtitle: "How long it is" },
];</pre></figure>
    <figure><figcaption>…are this in Lamhix</figcaption><div class="app"><div class="bar"><span>shout good morning</span></div><div class="rows"><div class="row"><span class="ico">📣</span><span class="t"><b>GOOD MORNING</b><small>In capitals</small></span></div><div class="row"><span class="ico">📣</span><span class="t"><b>12 letters</b><small>How long it is</small></span></div></div></div></figure>
  </div>
  <ol class="steps">
    <li><h2>Get a copy</h2><p>Open <a href="${SOURCE}">lamhix/extensions</a> on GitHub and press <b>Fork</b>: that makes a copy under your name. Then bring it to your computer. You need <a href="https://git-scm.com">Git</a> and <a href="https://nodejs.org">Node.js</a> 22 or newer.</p><pre>git clone https://github.com/<i>your-name</i>/extensions
cd extensions
npm install</pre></li>
    <li><h2>Start your extension</h2><p>This makes the folder <code>extensions/my-extension</code> with a small extension that works, and puts it in your Lamhix: type <code>my-extension</code> and a space there to try it. Leave it running while you work.</p><pre>npm start my-extension</pre></li>
    <li><h2>Make it yours</h2><p>Change the files in that folder. Each time you save, Lamhix has the change. <a href="${LAMHIX}/blob/main/docs/extensions.md">Everything it can do</a>.</p><dl class="files"><div><dt>main.ts</dt><dd>What it does: takes what is typed and returns rows</dd></div><div><dt>extension.toml</dt><dd>Its name and description, the word that opens it, its category, your name, your GitHub name for your picture, and the sites it asks</dd></div><div><dt>icon.svg</dt><dd>Its icon, if you draw one. Until then it has an emoji</dd></div></dl></li>
    <li><h2>Send it</h2><p>Stop the command of step 2 with Ctrl+C, and put your work on GitHub with these. Then open your copy there and press <b>Contribute</b>, then <b>Open pull request</b>. That is all.</p><pre>git add extensions/my-extension
git commit -m "Add My Extension"
git push</pre></li>
  </ol>
  </section>
  <section class="way ai" aria-label="Let your AI make it">
  <div class="stage c1">
    <div class="app">
      <label class="ask"><span>What should it do?</span><textarea id="wish" rows="1" dir="auto" placeholder="Say it in your own words, in any language"></textarea></label>
      <div class="rows" id="ideas">
        <button type="button" class="row"><span class="ico">🪙</span><span class="t"><b>Show the price of gold today, in any currency</b></span></button>
        <button type="button" class="row"><span class="ico">🎨</span><span class="t"><b>Give the code of a color when I type its name</b></span></button>
        <button type="button" class="row"><span class="ico">🎉</span><span class="t"><b>List the next public holidays of a country</b></span></button>
      </div>
      <div class="foot"><span role="status" id="copied">Copies your words, with a link to the instructions</span><button type="button" class="btn" id="copy">Copy for your AI</button></div>
    </div>
  </div>
  <ol class="after three">
    <li><b>Paste it</b>To any assistant that can run commands on your computer. It reads <a href="skill.md">these instructions</a>.</li>
    <li><b>Try it</b>It writes the extension and puts it in your Lamhix. Say what should be different until you like it.</li>
    <li><b>Say yes</b>Only then does it send your extension in, from your account on GitHub.</li>
  </ol>
  <p class="needs">Your computer needs <a href="https://git-scm.com">Git</a>, <a href="https://nodejs.org">Node.js</a> and the <a href="https://cli.github.com">GitHub CLI</a>. If one is missing, your assistant says how to get it.</p>
  </section>
  <h2 class="then">What happens then</h2>
  <ul class="after">
    <li><b>It is checked</b>A check runs by itself and says what is missing.</li>
    <li><b>Somebody reads it</b>All of the code. If something should change, you hear it in the pull request.</li>
    <li><b>It is in the store</b>Under your name, with your picture and a way to its code. People see which sites it goes to before they install it.</li>
    <li><b>You make it better</b>Send a change with the version one higher. Once it is read, everyone who has it gets it by itself.</li>
  </ul>
  <h2 class="then">What it should be like</h2>
  <ul class="rules"><li>It needs no account, no key and no tracking.</li><li>It names only the sites it needs.</li><li>It says in plain words when something didn’t work.</li><li>Its code can be read: nothing packed, nothing fetched and run.</li></ul>
</div></div>`,
});

if (!process.argv.includes("--only-serve")) await write();

async function write() {
  mkdirSync("public", { recursive: true });
  await Promise.all(people.map(picture));
  cpSync(tool("site"), "public", { recursive: true });
  writeFileSync("public/index.html", index);
  writeFileSync("public/add.html", add);
  for (const extension of extensions) {
    writeFileSync(`public/${extension.id}.html`, details(extension));
    if (extension.picture) cpSync(`extensions/${extension.id}/icon.svg`, `public/${extension.id}.svg`);
  }
  // What is no longer made, such as the page of one that is gone.
  const made = [...readdirSync(tool("site")), "index.html", "add.html", ...people.map(face), ...extensions.flatMap(({ id, picture }) => [`${id}.html`, picture && `${id}.svg`])];
  for (const name of readdirSync("public")) if (!made.includes(name)) rmSync(`public/${name}`, { recursive: true });
  console.log(`made public/ with ${extensions.length} extensions`);
}

/** Somebody's picture, asked for once. Without a connection it is a plain circle until the next time. */
async function picture(name) {
  const file = `public/${face(name)}`;
  if (existsSync(file)) return;
  try {
    const answer = await fetch(`https://github.com/${name}.png?size=112`, { signal: AbortSignal.timeout(10_000) });
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status}`);
    writeFileSync(file, Buffer.from(await answer.arrayBuffer()));
  } catch (err) {
    console.error(`no picture of ${name}: ${err.message}`);
  }
}

if (process.argv.some((arg) => arg.endsWith("serve"))) {
  const types = { html: "text/html", css: "text/css", js: "text/javascript", svg: "image/svg+xml", png: "image/png", md: "text/markdown" };
  const server = createServer((request, response) => {
    const path = new URL(request.url, "http://localhost").pathname.slice(1) || "index.html";
    // Only the names that are there, so nothing outside can be asked for.
    const name = [path, `${path}.html`].find((name) => readdirSync("public").includes(name));
    if (!name) return response.writeHead(404).end("Not here");
    response.writeHead(200, { "Content-Type": `${types[name.split(".").pop()]}; charset=utf-8` });
    response.end(readFileSync(`public/${name}`));
  });
  server.on("error", (err) => {
    // Another one shows the same files already.
    if (err.code !== "EADDRINUSE") throw err;
  });
  server.listen(4600, "127.0.0.1", () => console.log("http://localhost:4600"));
}
