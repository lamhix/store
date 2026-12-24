# Lamhix store

What [lamhix/extensions](https://github.com/lamhix/extensions) runs on the extensions of
[Lamhix](https://github.com/lamhix/lamhix). To make an extension, go there: `npm install`
brings all of this along.

| In a checkout of the extensions | |
|---|---|
| `npm start my-extension` | Makes one, or goes on with it: puts it in your Lamhix and shows its page (`start.js`) |
| `npm run build` | Checks every extension (`build.js`, and `icon.js` for the icons) |
| `npm run site` | Makes the website in `public`, plain files for any host (`site.js` and `site`) |
| `npm run release` | Sends out what is new: makes the list, has it signed and pushes it (`release.js`). GitHub does it after each change |

`examples.js` asks an extension for the rows that the pictures of the website are drawn
from. `lamhix.d.ts` is what an extension can use, the same file as in Lamhix.

## Working on it

With a checkout of the extensions beside this one, run `npm install` here, and then there:

```sh
node ../store/cli.js site --serve
```

The extensions stay with the version in their `package-lock.json` until
`npm update lamhix-store` there.

## License

[GPL-3.0](LICENSE), as Lamhix itself.
