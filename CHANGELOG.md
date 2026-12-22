# Changelog

Versions match the [`antiwebslop`](https://www.npmjs.com/package/antiwebslop) package on npm.

## 0.3.5

- The editor only answers on localhost: a request that arrives with another Host header is refused, WebSocket included.

## 0.3.4

- The panel no longer flips between light and dark while you drag a block. It settles when you let go.

## 0.3.2

First release with the code open.

- Anonymous usage count, announced the first time it runs and easy to turn off. See [Usage count](README.md#usage-count).

## 0.3.1

- After sending, the trial survives the reload when your agent saves, and comes off the page once the request is done.
- The panel keeps its own typeface on sites that don't define `--font-sans`.
