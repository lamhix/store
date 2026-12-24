// Runs one extension on its examples and writes down the rows. examples.js starts it, with
// no way to files, programs or what the environment holds: the code is somebody else's.
const { code, queries, saved, sites } = JSON.parse(await new Response(process.stdin).text());

// Only what is written at the end may be there.
console.log = console.info = console.debug = console.error;

const plainFetch = globalThis.fetch;
globalThis.fetch = async (url, options = {}) => {
  const { protocol, hostname } = new URL(url);
  if (protocol !== "https:" || !sites.includes(hostname)) throw new Error(`${hostname} is not in its sites`);
  // Services see the name that Lamhix gives them.
  return plainFetch(url, { ...options, headers: { "User-Agent": "lamhix", ...options.headers } });
};

const { search } = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
const examples = [];
for (const query of queries) {
  const kept = structuredClone(saved);
  globalThis.lamhix = {
    storage: {
      get: (key) => structuredClone(kept[key]),
      set: (key, value) => void (kept[key] = value),
      remove: (key) => void delete kept[key],
      keys: () => Object.keys(kept),
    },
  };
  try {
    examples.push({ query, rows: (await search(query)) ?? [] });
  } catch (err) {
    examples.push({ query, wrong: String(err?.stack ?? err) });
  }
}
process.stdout.write(JSON.stringify(examples), () => process.exit());
