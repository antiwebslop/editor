// El buzón del pedido y las piezas del dictado. JavaScript sin dependencias, con Node 20 o más.
import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// ————— Quién puede usarlo

// Solo la propia página en esta computadora: el host tiene que ser localhost y,
// para escribir, el Origin el mismo. Otra web abierta no deja pedidos ni usa el dictado.
/** @param {{ metodo: string, host: string | null | undefined, origen: string | null | undefined }} pedido */
export function permitido({ metodo, host, origen }) {
  if (!/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "")) return false;
  return metodo === "GET" || metodo === "HEAD" || origen === `http://${host}`;
}

// ————— El buzón: "Enviar a tu agente" deja el pedido en .antiwebslop/pedido.md
// y el agente lo borra cuando lo aplicó (o llama a editor_request con applied).

export const PEDIDO = ".antiwebslop/pedido.md";
export const MAXIMO = 200_000;
/** @param {string} raiz */
const archivo = (raiz) => path.join(raiz, ...PEDIDO.split("/"));

/** @param {string} raiz */
export const pendiente = (raiz) => stat(archivo(raiz)).then(() => true, () => false);

/** @param {string} raiz @returns {Promise<string | null>} */
export const leer = (raiz) => readFile(archivo(raiz), "utf8").catch(() => null);

/** @param {string} raiz @param {string} texto @returns {Promise<boolean>} */
export async function dejar(raiz, texto) {
  if (!texto || texto.length > MAXIMO) return false;
  await mkdir(path.dirname(archivo(raiz)), { recursive: true });
  await writeFile(archivo(raiz), texto);
  return true;
}

/** @param {string} raiz */
export const borrar = (raiz) => rm(archivo(raiz), { force: true });

// ————— El dictado
// El dictado del navegador solo anda en Chrome y Safari, así que la voz se
// transcribe en la propia página con Whisper, dentro de un worker. Estas piezas se
// sirven desde esta computadora, para que la página no pida nada a otro dominio:
//   obrero.js  el worker
//   lib.js     transformers.js
//   ort/…      el motor en WebAssembly (onnxruntime-web)
//   modelo/…   whisper-small
// La librería y el motor se bajan una sola vez de jsDelivr, con la versión fijada y
// su sha256 revisado; el modelo, de Hugging Face (entre 250 y 500 MB según la placa
// de video). Todo queda en ~/.cache/antiwebslop. El audio no sale de la página.

const MODELO = "onnx-community/whisper-small";
const CACHE = path.join(os.homedir(), ".cache", "antiwebslop");
const TRANSFORMERS = "4.3.2";
const ORT = "1.31.0-dev.20260914-8d85527a0";
const CDN_ORT = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT}/dist`;

// Lo que el worker pide de verdad: transformers.js entero y, de onnxruntime-web, el
// motor asyncify (el de siempre, con WebGPU o sin ella) y el simple, que usa Safari
// anterior al 26 sin WebGPU. Los sha256 son de los archivos publicados en npm.
const PIEZAS = {
  "lib.js": {
    url: `https://cdn.jsdelivr.net/npm/@huggingface/transformers@${TRANSFORMERS}/dist/transformers.min.js`,
    sha256: "8b5a3171f8876bab2b1820a7d65eb87628e3d30bb5ea85b9dd398e76eb34decb",
    destino: path.join(CACHE, `transformers@${TRANSFORMERS}`, "transformers.min.js"),
  },
  ...Object.fromEntries(
    [
      ["ort-wasm-simd-threaded.asyncify.mjs", "0966b6105cd936744498aa60df7a22cbd47af3374dbc64a9ab561c08a71e3611"],
      ["ort-wasm-simd-threaded.asyncify.wasm", "49871f5a4409519797e127440868a6d1923339d9185907f301a5b2a1d90af082"],
      ["ort-wasm-simd-threaded.mjs", "c57ca56328877353a575e51bbca6f18450027d6c9bf2307a2cb2c41363b4de9f"],
      ["ort-wasm-simd-threaded.wasm", "06ba057753da3847e4c24f02d91ab133455b0817c69a44993a9a53a2146df9e3"],
    ].map(([nombre, sha256]) => [`ort/${nombre}`, { url: `${CDN_ORT}/${nombre}`, sha256, destino: path.join(CACHE, `onnxruntime-web@${ORT}`, nombre) }]),
  ),
};

// El worker. Todo lo pide relativo a su propia URL: así anda igual en
// /__antiwebslop/voz/ (el proxy del paquete).
export const OBRERO = `
let oir;
let rapido = false;
const aqui = new URL("./", location.href);
const cargar = () => (oir ??= (async () => {
  const { pipeline, env } = await import("./lib.js");
  env.allowLocalModels = false;
  env.remoteHost = location.origin;
  env.remotePathTemplate = new URL("modelo/", aqui).pathname + "{model}/";
  env.backends.onnx.wasm.wasmPaths = new URL("ort/", aqui).href;
  env.backends.onnx.wasm.numThreads = 1;
  // Con WebGPU (la placa de video) el codificador transcribe al instante; sin
  // ella, todo en CPU, más lento. En media precisión pesa la mitad.
  const placa = await navigator.gpu?.requestAdapter().catch(() => null);
  const media = !!placa?.features.has("shader-f16");
  rapido = !!placa;
  return pipeline("automatic-speech-recognition", ${JSON.stringify(MODELO)}, {
    dtype: placa ? { encoder_model: media ? "fp16" : "fp32", decoder_model_merged: "q8" } : "q8",
    device: placa ? { encoder_model: "webgpu", decoder_model_merged: "wasm" } : "wasm",
    progress_callback: (p) => p.status === "progress" && /encoder/.test(p.file) && postMessage({ baja: Math.round(p.progress) }),
  });
})().catch((e) => { oir = undefined; throw e; }));
onmessage = async ({ data }) => {
  try {
    const escuchar = await cargar();
    if (!data.audio) return postMessage({ listo: true, rapido });
    const r = await escuchar(data.audio, { task: "transcribe", chunk_length_s: 30, stride_length_s: 5, ...(data.idioma && { language: data.idioma }) });
    postMessage({ n: data.n, texto: r.text.trim() });
  } catch (e) {
    postMessage({ n: data.n, error: String(e) });
  }
};
`;

/** @type {Record<string, string>} */
const TIPOS = { ".js": "text/javascript", ".mjs": "text/javascript", ".wasm": "application/wasm", ".json": "application/json", ".onnx": "application/octet-stream" };
/** @param {string} ruta */
export const tipo = (ruta) => TIPOS[path.extname(ruta)] ?? "application/octet-stream";

/** @type {Map<string, Promise<void>>} */
const bajando = new Map();

// Baja una vez a la caché, por un archivo .parte que solo se renombra completo (y,
// si trae sha256, solo si coincide). Dos pedidos a la vez esperan la misma bajada.
/** @param {string} url @param {string} destino @param {string} [sha256] */
async function enCache(url, destino, sha256) {
  if (await stat(destino).then(() => true, () => false)) return readFile(destino);
  const baja =
    bajando.get(destino) ??
    (async () => {
      const r = await fetch(url, { headers: { "User-Agent": "antiwebslop-editor" } });
      if (!r.ok || !r.body) throw new Error(`${url}: HTTP ${r.status}`);
      await mkdir(path.dirname(destino), { recursive: true });
      const parte = `${destino}.parte`;
      const suma = createHash("sha256");
      await pipeline(
        Readable.fromWeb(/** @type {any} */ (r.body)),
        async function* (trozos) {
          for await (const t of trozos) {
            suma.update(t);
            yield t;
          }
        },
        createWriteStream(parte),
      );
      const hecho = suma.digest("hex");
      if (sha256 && hecho !== sha256) {
        await rm(parte, { force: true });
        throw new Error(`${url}: el sha256 no coincide (${hecho})`);
      }
      await rename(parte, destino);
    })().finally(() => bajando.delete(destino));
  bajando.set(destino, baja);
  await baja;
  return readFile(destino);
}

const RUTA_MODELO = new RegExp(`^modelo/${MODELO}/((?:onnx/)?[\\w.-]+\\.(?:json|onnx))$`);

// Lo que pide el worker, por su ruta debajo de voz/. Null si no es una pieza.
/** @param {string} ruta @returns {Promise<{ cuerpo: string | Buffer, tipo: string } | null>} */
export async function voz(ruta) {
  if (ruta === "obrero.js") return { cuerpo: OBRERO, tipo: tipo(ruta) };
  const pieza = Object.hasOwn(PIEZAS, ruta) ? PIEZAS[/** @type {keyof typeof PIEZAS} */ (ruta)] : null;
  if (pieza) return { cuerpo: await enCache(pieza.url, pieza.destino, pieza.sha256), tipo: tipo(ruta) };
  const m = RUTA_MODELO.exec(ruta);
  if (m && !m[1].includes("..")) {
    const destino = path.join(CACHE, ...MODELO.split("/"), ...m[1].split("/"));
    return { cuerpo: await enCache(`https://huggingface.co/${MODELO}/resolve/main/${m[1]}`, destino), tipo: tipo(ruta) };
  }
  return null;
}
