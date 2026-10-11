import manifest from "./novo-manifest.json";

type Entry = { hash: string; w: number; h: number; widths: number[]; full: boolean };
const NOVO = manifest as Record<string, Entry>;

const BUCKET_MARKER = "/storage/v1/object/public/site-images/";

/** URL da variante de um asset de marca (/novo) na largura pedida — ou a mais próxima acima. */
export function novoUrl(name: string, width: number): string {
  const e = NOVO[name];
  const w = e.widths.find((v) => v >= width);
  if (w) return `/novo/r/${name}.${e.hash}-${w}.webp`;
  return e.full ? `/novo/${name}.webp` : `/novo/r/${name}.${e.hash}-${e.widths[e.widths.length - 1]}.webp`;
}

/** srcset completo de um asset de marca, para <img>/<source> escritos à mão. */
export function novoSrcSet(name: string): string {
  const e = NOVO[name];
  const set = e.widths.map((w) => `/novo/r/${name}.${e.hash}-${w}.webp ${w}w`);
  if (e.full) set.push(`/novo/${name}.webp ${e.w}w`);
  return set.join(", ");
}

/**
 * Loader do next/image (next.config → images.loaderFile). Não usa o otimizador
 * da Vercel (cota esgotada → 402):
 * - assets de marca em /novo → variantes pré-geradas por scripts/optimize-novo-responsive.mjs;
 * - imagens do bucket do Supabase → /img/<largura>/<caminho> (Sharp, cache de 1 ano);
 * - qualquer outra origem → URL original.
 */
export default function imageLoader({ src, width }: { src: string; width: number; quality?: number }): string {
  const novo = /^\/novo\/([\w-]+)\.webp$/.exec(src);
  if (novo && NOVO[novo[1]]) return novoUrl(novo[1], width);

  const i = src.indexOf(BUCKET_MARKER);
  if (i >= 0) return `/img/${width}/${src.slice(i + BUCKET_MARKER.length)}`;

  return src;
}
