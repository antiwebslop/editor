# Contributing

Issues and pull requests are welcome, in English or Spanish.

For a bug, tell us your framework, browser and operating system. For something big, open an issue first so we can agree on it before you write it.

## Set it up

You need Node 20 or later.

```bash
npm install
npm run build
npm start -- 3000   # the port of any site you have running
```

After changing `src/`, build again and reload the page.

## Before you open a pull request

```bash
npm run check   # types
npm run build
npm test        # opens the editor on a tiny site and sends a request
```

- `src/` is plain TypeScript with no framework and no dependencies. Please keep it that way: it runs inside other people's pages.
- Text people see lives in `src/idioma.ts`, in Spanish and English.
- Comments in the code are in Spanish. Yours can be in English.

## How changes land

The editor is developed inside the Anti Web Slop repo, which is private, and copied here on each release. When a pull request is accepted, we apply it there too, so the next copy keeps it.
