// Junta src/ en un solo archivo, lib/editor/editor.js, que el proxy agrega a cada página.
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const raiz = fileURLToPath(new URL('..', import.meta.url));

// Se monta cuando la página terminó de cargar, y solo en la ventana de arriba, no en cada iframe.
const arranque = `
import { montar } from "./src/editor.ts";
if (!window.__antiwebslopEditor && window.top === window) {
  window.__antiwebslopEditor = true;
  const ir = () => setTimeout(() => montar({ base: "/__antiwebslop" }), 800);
  if (document.readyState === "complete") ir();
  else addEventListener("load", ir, { once: true });
}
`;

await build({
  stdin: { contents: arranque, resolveDir: raiz, sourcefile: 'arranque.ts', loader: 'ts' },
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
  outfile: `${raiz}/lib/editor/editor.js`,
  logLevel: 'info',
});
