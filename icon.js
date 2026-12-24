// What an icon.svg may be. It is shown on the website and in Lamhix, so it is only shapes
// and colours: no code, no text, nothing from elsewhere.
const SHAPES = new Set(
  "svg g path rect circle ellipse line polyline polygon defs linearGradient radialGradient stop clipPath mask title".split(" "),
);
const TAG = /<(\/?)([A-Za-z]+)((?:\s+[A-Za-z][\w:-]*\s*=\s*(?:"[^"<>]*"|'[^'<>]*'))*)\s*(\/?)>/y;

/** What is wrong with it, or nothing. */
export function wrongWith(svg) {
  if (svg.length > 20_000) return "must be smaller than 20 KB";
  const text = svg.replace(/^\s*<\?xml[^>]*\?>/, "").replace(/<!--[\s\S]*?-->/g, "").trim();
  if (/[&\\]/.test(text)) return "must not have & or \\ in it";
  const open = [];
  let at = 0;
  while (at < text.length) {
    TAG.lastIndex = at;
    const tag = TAG.exec(text);
    if (!tag) return `can't be read from here: ${text.slice(at, at + 40)}`;
    const [all, closing, name, attributes, empty] = tag;
    if (!SHAPES.has(name)) return `must be only shapes, without <${name}>`;
    if (!at && (name !== "svg" || closing || empty)) return "must start with <svg>";
    if (closing) {
      if (open.pop() !== name) return `closes <${name}> in the wrong place`;
    } else {
      if (at && !open.length) return "must have only one <svg>";
      const wrong = [...attributes.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].find(
        ([, key, a, b]) =>
          /^on/i.test(key) ||
          (/href$/i.test(key) && !(a ?? b).startsWith("#")) ||
          /url\(\s*(?!#)|@|javascript:/i.test(a ?? b),
      );
      if (wrong) return `must not have ${wrong[1]} like this: ${wrong[0]}`;
      if (!at) {
        if (!/xmlns\s*=\s*["']http:\/\/www\.w3\.org\/2000\/svg["']/.test(attributes)) return 'needs xmlns="http://www.w3.org/2000/svg"';
        const box = /viewBox\s*=\s*["']([^"']*)["']/.exec(attributes)?.[1].trim().split(/[\s,]+/) ?? [];
        const [width, height] = box.slice(2).map(Number);
        if (!(width > 0) || width !== height) return 'needs a square viewBox, such as "0 0 64 64"';
      }
      if (!empty) open.push(name);
    }
    at += all.length;
    // Between tags there is only space, but for a title.
    const next = text.indexOf("<", at);
    const between = text.slice(at, next < 0 ? undefined : next);
    if (between.trim() && open.at(-1) !== "title") return `must not have text: ${between.trim().slice(0, 40)}`;
    at += between.length;
  }
  return open.length || !text ? "is not a whole <svg>" : undefined;
}
