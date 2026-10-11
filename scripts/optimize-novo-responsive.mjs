// Gera as variantes responsivas dos assets de marca: public/novo/<nome>.webp →
// public/novo/r/<nome>.<hash>-<largura>.webp + lib/novo-manifest.json.
// O hash vem do conteúdo do original, então o nome muda quando a imagem muda
// e as variantes podem ter cache imutável. Rodar de novo ao trocar um asset.
// Uso: node scripts/optimize-novo-responsive.mjs
import sharp from "sharp";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const SRC = join(__dirname, "..", "public", "novo");
const OUT = join(SRC, "r");
const MANIFEST = join(__dirname, "..", "lib", "novo-manifest.json");

const FOTO = 82; // fotos
const LOGO = 92; // logos/recortes com transparência

// [nome (sem ext), larguras, qualidade]
const JOBS = [
  ["simbolo", [96, 160, 256], LOGO],
  ["logo-menu", [96, 160, 256, 384], LOGO],
  ["logo-rodape", [256, 384, 480, 640], LOGO],

  ["hero", [828, 1080, 1440], FOTO],
  ["predio", [384, 480, 640, 828, 1080], FOTO],
  ["brilho", [480, 640, 828, 1080], FOTO],
  ["carrossel", [480, 640, 828, 1080], FOTO],
  ["tendencias-fundo", [828, 1080, 1440, 1920], FOTO],

  ["cat-iluminacao-off", [480, 640, 828, 1080], FOTO],
  ["cat-iluminacao-on", [480, 640, 828, 1080], FOTO],
  ["cat-componentes-off", [480, 640, 828, 1080], FOTO],
  ["cat-componentes-on", [480, 640, 828, 1080], FOTO],
  ["cat-acessorios-off", [480, 640, 828, 1080], FOTO],
  ["cat-acessorios-on", [480, 640, 828, 1080], FOTO],

  ["galeria-1", [256, 384, 480, 640], FOTO],
  ["galeria-2", [256, 384, 480, 640], FOTO],
  ["galeria-3", [256, 384, 480, 640], FOTO],
  ["galeria-4", [256, 384, 480, 640], FOTO],
  ["galeria-5", [256, 384, 480, 640], FOTO],
];

// Recorte quadrado central do hero para telas em pé: o banner cobre a tela
// inteira (object-cover), então no celular só o miolo aparece. Mesma imagem na
// tela, sem baixar as laterais que ficam fora.
const HERO_SQ = { from: "hero", name: "hero-sq", widths: [480, 640, 828], quality: 88 };

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const manifest = {};
let total = 0;

async function emit(pipeline, name, hash, width, quality) {
  const buf = await pipeline
    .resize({ width, withoutEnlargement: true })
    .webp({ quality, alphaQuality: 100, effort: 6 })
    .toBuffer();
  writeFileSync(join(OUT, `${name}.${hash}-${width}.webp`), buf);
  total += buf.length;
  return Math.round(buf.length / 1024);
}

for (const [name, widths, quality] of JOBS) {
  const input = readFileSync(join(SRC, `${name}.webp`));
  const hash = createHash("sha1").update(input).digest("hex").slice(0, 8);
  const meta = await sharp(input).metadata();
  const sizes = [];
  for (const w of widths.filter((w) => w < meta.width)) {
    sizes.push(`${w}:${await emit(sharp(input), name, hash, w, quality)}KB`);
  }
  manifest[name] = { hash, w: meta.width, h: meta.height, widths: widths.filter((w) => w < meta.width), full: true };
  console.log(`✓ ${name}  ${meta.width}x${meta.height}  ${sizes.join("  ")}`);
}

{
  const { from, name, widths, quality } = HERO_SQ;
  const input = readFileSync(join(SRC, `${from}.webp`));
  const hash = createHash("sha1").update(input).digest("hex").slice(0, 8);
  const meta = await sharp(input).metadata();
  const side = Math.min(meta.width, meta.height);
  const crop = () =>
    sharp(input).extract({
      left: Math.round((meta.width - side) / 2),
      top: Math.round((meta.height - side) / 2),
      width: side,
      height: side,
    });
  const all = [...widths.filter((w) => w < side), side];
  const sizes = [];
  for (const w of all) sizes.push(`${w}:${await emit(crop(), name, hash, w, quality)}KB`);
  manifest[name] = { hash, w: side, h: side, widths: all, full: false };
  console.log(`✓ ${name}  ${side}x${side}  ${sizes.join("  ")}`);
}

writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2) + "\n");
console.log(`\n${readdirSync(OUT).length} arquivos, ${Math.round(total / 1024)}KB → public/novo/r + lib/novo-manifest.json`);
