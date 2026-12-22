import { spawn } from 'node:child_process';

// BROWSER=none (la convención de create-react-app y compañía) no abre nada: para máquinas
// sin pantalla, donde la persona copia el link.
export function abrirNavegador(url) {
  if (process.env.BROWSER === 'none') return;
  const [cmd, args] = process.platform === 'darwin' ? ['open', [url]]
    : process.platform === 'win32' ? ['cmd', ['/c', 'start', '""', url.replace(/&/g, '^&')]]
    : ['xdg-open', [url]];
  try {
    const p = spawn(cmd, args, { stdio: 'ignore', detached: true });
    p.on('error', () => {});
    p.unref();
  } catch {}
}
