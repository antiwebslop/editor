# Anti Web Slop editor

Some changes are hard to prompt: "make the title a bit bigger", "no, a bit less". This editor opens on top of your own site in localhost, you change things like on a canvas, and your coding agent writes them into your code.

```bash
npx antiwebslop editor
```

Run it in your project's folder with your dev server running. Free, no account.

## What you can do

- Move things, and change size, spacing, corners, color, order and text, right on your page.
- Leave notes on the exact spot, typed or spoken.
- Compare before and after.
- Press Send. Then tell your agent "apply the editor request".

The editor never touches your files. Send leaves the request in `.antiwebslop/pedido.md` in your project, with the selector, the component and the before and after of each change. Your agent reads it and writes it the way your project already does things. When it's done, the trial comes off the page.

It works with Claude Code, Cursor, Codex or any agent that can read a file. You can also copy the request and paste it.

## Options

```bash
npx antiwebslop editor 5173                           # tell it the port
npx antiwebslop editor http://localhost:3000/pricing  # or the page
```

- `--no-open`: don't open the browser.
- `--no-mcp`: don't add the MCP. If Claude Code is installed and doesn't have it, the editor runs `claude mcp add antiwebslop -- npx -y antiwebslop mcp`, so your agent can read requests with the `editor_request` tool.

Add `.antiwebslop/` to your `.gitignore`.

## How it works

A local proxy passes everything through to your dev server, hot reload included, and adds one script to each page. Nothing gets installed in your project. It finds Next, Vite, Astro, Remix, Angular, Django, Rails and others on their usual ports.

Dictation runs Whisper inside your browser, so your voice never leaves your computer. The first time, it downloads the model (250 to 500 MB) to `~/.cache/antiwebslop`.

## Usage count

It counts its use anonymously: first run on a computer, each time it opens, when it finds no dev server, when you send a request (only how many elements and notes it has) and when your agent finishes it (how many minutes it took). Each one carries the version, Node version, operating system, language and a random number for your computer. It never sends your code, your text, your notes, your folder or your site's address. It tells you the first time, before sending anything, and it's off in CI. All of it is in [`lib/uso.js`](lib/uso.js).

Turn it off with `npx antiwebslop telemetry off`, `ANTIWEBSLOP_TELEMETRY=0` or `DO_NOT_TRACK=1`.

## Run it from here

```bash
npm install
npm run build
npm start -- 3000
```

- `src/`: the editor, plain TypeScript with no framework.
- `lib/editor.js`: the proxy. `lib/editor/servidor.mjs`: the request file and dictation.
- `lib/pedido.js`: the `editor_request` tool.

Comments in the code are in Spanish. Issues and pull requests are welcome in English or Spanish.

## License

MIT for the code. The Anti Web Slop name and logo aren't included: if you publish your own version, use yours.

The `antiwebslop` npm package also brings the [Anti Web Slop MCP](https://antiwebslop.com/en/mcp), with its design library and the Slop Score. That part isn't in this repo and needs an account.
