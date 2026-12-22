// El idioma del editor: inglés salvo que sea castellano. Fuera de la demo, el
// del navegador de quien programa; en la demo, el de la página.
let ingles = false;
export function ponerIdioma(idioma?: string) {
  ingles = !(idioma || navigator.language || "es").toLowerCase().startsWith("es");
}
export const t = (es: string, en: string) => (ingles ? en : es);
