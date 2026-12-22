// El contador de uso del editor visual: anónimo, avisado y se apaga. Es todo lo que manda:
//   editor_npx_instalado     la primera vez en esta compu
//   editor_npx_abierto       cada vez que se corre
//   editor_npx_sin_servidor  se corrió, pero no había ningún servidor de desarrollo
//   editor_npx_enviado       se envió un pedido: cuántos elementos y cuántas notas, solo el número
//   editor_npx_aplicado      el agente terminó ese pedido: cuántos minutos tardó
// Con cada uno van la versión, la de Node, el sistema, el idioma y un número al azar de esta compu.
// Nunca el código, los textos, las notas, la carpeta ni la dirección de la web.
// Se apaga con `npx antiwebslop telemetry off`, ANTIWEBSLOP_TELEMETRY=0 o DO_NOT_TRACK=1.
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir, platform } from 'node:os';
import { join } from 'node:path';
import { VERSION } from './config.js';

// La clave de proyecto de PostHog es pública: solo sirve para mandar eventos, no para leerlos.
const CLAVE = 'phc_uaLTpe2PhaYuJupQjFtyCJiXWMXQNHVcJt4jVDQKtbCs';
const DESTINO = process.env.ANTIWEBSLOP_TELEMETRY_URL || 'https://us.i.posthog.com/i/v0/e/';
const CARPETA = process.env.ANTIWEBSLOP_HOME || join(homedir(), '.antiwebslop');
const ARCHIVO = join(CARPETA, 'uso.json');

const idioma = Intl.DateTimeFormat().resolvedOptions().locale.slice(0, 2);
const t = (es, en) => (idioma === 'es' ? es : en);

function leer() {
  try {
    return JSON.parse(readFileSync(ARCHIVO, 'utf8'));
  } catch {
    return null;
  }
}

function guardar(datos) {
  try {
    mkdirSync(CARPETA, { recursive: true, mode: 0o700 });
    writeFileSync(ARCHIVO, JSON.stringify(datos, null, 2));
    return true;
  } catch {
    return false;
  }
}

function apagado() {
  const v = process.env.ANTIWEBSLOP_TELEMETRY;
  if (v && /^(0|off|false|no)$/i.test(v)) return true;
  if (process.env.DO_NOT_TRACK && process.env.DO_NOT_TRACK !== '0') return true;
  if (process.env.CI || process.env.ANTIWEBSLOP_NO_REPORTAR) return true;
  return leer()?.apagado === true;
}

// Nunca frena ni hace fallar el editor: si no hay red, el evento se pierde.
async function mandar(id, evento, datos = {}) {
  try {
    await fetch(DESTINO, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        api_key: CLAVE,
        event: evento,
        distinct_id: id,
        properties: {
          ...datos,
          version: VERSION,
          node: process.versions.node.split('.')[0],
          sistema: platform(),
          idioma,
          // Sin perfil de persona, sin ubicación y sin guardar la IP.
          $process_person_profile: false,
          $geoip_disable: true,
          $ip: '0.0.0.0',
        },
      }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {}
}

/** Cuenta un evento. La primera vez avisa en la terminal antes de mandar nada. */
export async function contar(evento, datos) {
  if (apagado()) return;
  let guardado = leer();
  const nuevo = !guardado?.id;
  if (nuevo) {
    guardado = { ...guardado, id: randomUUID() };
    // Si no se puede recordar el número ni que ya se avisó, no se cuenta.
    if (!guardar(guardado)) return;
    console.log(
      t(
        '\nEl editor cuenta su uso de forma anónima (cuántas veces se abre y se envía), nunca tu código,\ntus textos ni tu web. Se apaga con: npx antiwebslop telemetry off\n',
        '\nThe editor counts its use anonymously (how often it is opened and sent), never your code,\nyour text or your site. Turn it off with: npx antiwebslop telemetry off\n',
      ),
    );
  }
  await Promise.all([nuevo && mandar(guardado.id, 'editor_npx_instalado'), mandar(guardado.id, evento, datos)]);
}

/** Lo único que se cuenta de un pedido: cuántos elementos y cuántas notas tiene. */
export const medidaDe = pedido => ({
  elementos: (pedido.match(/^### \d+\. /gm) || []).length,
  notas: (pedido.match(/^- (Nota|Note)\b/gm) || []).length,
});

/** `npx antiwebslop telemetry [on|off]` */
export function telemetria(orden) {
  if (orden === 'off' || orden === 'on') {
    if (!guardar({ ...leer(), apagado: orden === 'off' })) throw new Error(t(`No pude escribir ${ARCHIVO}.`, `Could not write ${ARCHIVO}.`));
  }
  console.log(apagado() ? t('El contador de uso está apagado.', 'Usage counting is off.') : t('El contador de uso está prendido. Se apaga con: npx antiwebslop telemetry off', 'Usage counting is on. Turn it off with: npx antiwebslop telemetry off'));
}
