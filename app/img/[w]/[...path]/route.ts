import { NextRequest } from "next/server";
import sharp from "sharp";

export const runtime = "nodejs"; // Sharp needs Node.js runtime

const BUCKET = "site-images";

// Mesmas larguras do next.config (deviceSizes + imageSizes) — qualquer outra é recusada,
// senão a rota viraria um redimensionador aberto.
const WIDTHS = new Set([96, 160, 256, 384, 480, 640, 828, 1080, 1440, 1920]);
// Só arquivos que lib/upload.ts grava: <pasta>/<timestamp>-<random>.<ext>
const PATH_RE = /^(site|products|blog)\/[\w.-]+\.(webp|jpe?g|png|gif|avif)$/i;

const QUALITY = 82;

/**
 * Redimensiona uma imagem do bucket para a largura pedida (WebP).
 * Substitui o otimizador da Vercel (cota esgotada) para as imagens enviadas
 * pelo painel. O caminho no bucket nunca é reescrito (upsert: false), então a
 * resposta pode ficar 1 ano no CDN e no navegador.
 */
export async function GET(_req: NextRequest, { params }: { params: { w: string; path: string[] } }) {
  const width = Number(params.w);
  const path = params.path.join("/");
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!base || !WIDTHS.has(width) || !PATH_RE.test(path) || path.includes("..")) {
    return new Response("Not found", { status: 404 });
  }

  const upstream = await fetch(`${base}/storage/v1/object/public/${BUCKET}/${path}`, { cache: "no-store" });
  if (!upstream.ok) return new Response("Not found", { status: 404 });

  try {
    const input = Buffer.from(await upstream.arrayBuffer());
    // GIF animado segue animado; nunca aumenta além do original.
    const output = await sharp(input, { animated: true })
      .resize({ width, withoutEnlargement: true })
      .webp({ quality: QUALITY, effort: 4 })
      .toBuffer();

    return new Response(new Uint8Array(output), {
      headers: {
        "Content-Type": "image/webp",
        "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      },
    });
  } catch (err) {
    console.error("[img]", path, err);
    return new Response("Not found", { status: 404 });
  }
}
