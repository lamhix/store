---
name: lamhix-extension
description: Makes an extension for Lamhix, the launcher for Windows, macOS and Linux, tries it on this computer and offers it to the store. Use it when somebody wants an extension for Lamhix made, changed or sent in.
---

# Make an extension for Lamhix

An extension adds a search to Lamhix: the person types its keyword and a space, and rows come
from its code as they type on. You write it, they try it in their own Lamhix, and when they
say so, it is offered to the store as a pull request.

Do the steps in order. Tell the person in plain words what you are doing; they may not
program. Never ask for a password or a token, and never publish anything they haven't seen.

## 1. Settle what it does

You need to know what is typed after the keyword, what the rows show, and what Enter does.
Ask only for what you can't tell from their words.

- See what is there: `gh api repos/lamhix/extensions/contents/extensions --jq '.[].name'`.
  If one does nearly this, offer to improve that one instead.
- If it needs a site, find a service that is free, answers over https, and needs no account
  and no key. Ask it once with `curl` and build on what it really answers, not on memory. If
  there is no such service, say so and stop: the store takes none with a key.
- What it can't do: read files, start programs, use the clipboard by itself, run in the
  background, show anything but rows.

## 2. Get ready

Needed: Git, Node.js 22 or newer, Lamhix, and for sending it the GitHub CLI. Check with
`git --version`, `node --version` and `gh auth status`. If something is missing, tell the
person how to install it, or to run `gh auth login` themselves, and wait.

```sh
gh repo fork lamhix/extensions --clone    # a copy under their name, and here
cd extensions
npm install
git switch -c my-extension
```

If they have a fork already, `gh repo sync` it, clone it and make the branch from `main`.

## 3. Make it

```sh
npm start my-extension once
```

The name is small letters, digits and `-`. This makes `extensions/my-extension` with a small
extension that works. Run it again after each change: it checks the extension, puts it in the
Lamhix of this computer and writes what its examples answer to `answers/my-extension.json`.
Before you write, read:

- `node_modules/lamhix-store/lamhix.d.ts`: all that an extension can use.
- `extensions/weather/main.ts` for one that asks a site, `extensions/notes/main.ts` for one
  that remembers things.

### extension.toml

| | |
|---|---|
| `name` | As people would look for it: `Rust Crates` |
| `description` | Shorter than 70 letters, no full stop, says what it does |
| `keyword` | One short word that no other extension uses, and not `f`, `fo`, `b`, `p`, `w`, `ws`, `clip`, `kill`, `port`, `timer` or `store` |
| `category` | Where it is in the store: `everyday`, `developers`, `knowledge`, `design`, `fun`, or `other` if none of them fits |
| `also` | Other words for it, also in other languages. Optional |
| `author` | The person's name, as they want it shown. Never Lamhix |
| `contributors` | GitHub names of who wrote it: `gh api user --jq .login` |
| `version` | `1`, and one more with every change once it is in the store |
| `main` | Always `"main.js"`, also when you write `main.ts` |
| `examples` | Two or three searches that show it at its best. The store runs them and plays them on its page. If it shows little without something saved, put that in `saved.json` |
| `sites` | Each site it asks, only the name: `api.example.com`. Leave it out if there is none |
| `delay_ms` | `300` when it asks a site, so that it isn't asked for every letter |

### main.ts

```ts
export const search: Lamhix.Search = async (typed) => {
  const query = typed.trim();
  if (!query) return [{ title: "Type a word", subtitle: "For example: define cat" }];
  const answer = await fetch(`https://api.example.com/find?q=${encodeURIComponent(query)}`);
  if (!answer.ok) throw new Error(`example.com answered ${answer.status}. Try again in a moment`);
  const { results } = await answer.json();
  if (!results.length) return [{ title: `Nothing found for “${query}”` }];
  return results.map((found: any) => ({
    title: found.word,
    subtitle: found.meaning,
    action: { type: "copy", text: found.meaning },
  }));
};
```

- Enter copies the title unless the row has an `action`: `copy`, `paste`, `open` (a web
  address) or `run`, which calls the `action` you export.
- It is not a browser and not Node: no `window`, `URL`, `Intl`, `require`, and no packages
  that need them. Up to 3 seconds of work without a pause, 64 MB, and 1 MB in
  `lamhix.storage`.
- The best answer goes first. Ten rows are plenty. Something useful for an empty search.
- Say in plain words when nothing is found or a site doesn't answer. Never make up an answer.
- Arabic is typed in several spellings: compare without marks, with أإآ as ا and ة as ه.
- Simple code that a stranger can read in one go: somebody will. Nothing packed, and nothing
  fetched and run.

### icon.svg

A square picture, such as `viewBox="0 0 64 64"`, with a background of its own and one clear
shape. Only shapes and gradients: no text, no pictures, no scripts, no style sheets. Draw your
own; don't copy a company's logo. Take the `icon` line out of `extension.toml` then.

## 4. Try it

1. Run `npm start my-extension once` and read `answers/my-extension.json`: the rows it
   really gives. The store makes its own when it takes the extension in; don't send yours.
   Are they right, and would the person understand them?
2. Try what goes wrong too: put an odd search in `examples` for a moment, look, and take it
   out again.
3. `npm run build` must say that all extensions are fine.
4. Ask the person to open Lamhix, type the keyword and a space, and try it. Change what they
   don't like, and repeat.

## 5. Send it, once they say yes

Show them what will be public: the files, their name, their GitHub name, and the text of the
pull request. Wait for a clear yes to sending it. Then:

```sh
git add extensions/my-extension
git status --short                  # only that folder
git commit -m "Add My Extension"
git push -u origin my-extension
gh pr create --repo lamhix/extensions --title "Add My Extension" --body "…"
```

The text says, in a few sentences, what it does, which sites it asks and why, and how it was
tried. Give the person the link. Somebody reads all of the code before it is in the store,
and may ask for changes there: make them on the same branch and push again.
