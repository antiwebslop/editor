#!/usr/bin/env node
// En npm esto mismo es `npx antiwebslop editor`.
import { existsSync } from 'node:fs';

const [orden, ...resto] = process.argv.slice(2);
if (orden === 'telemetry') {
  const { telemetria } = await import('../lib/uso.js');
  telemetria(resto[0]);
} else if (!existsSync(new URL('../lib/editor/editor.js', import.meta.url))) {
  console.error('Build it first: npm run build');
  process.exitCode = 1;
} else {
  const { editor } = await import('../lib/editor.js');
  await editor(process.argv.slice(2));
}
