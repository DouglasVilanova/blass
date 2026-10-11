/** @type {import('next').NextConfig} */
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Mesmo efeito do frame-ancestors 'self' do CSP, para navegadores e scanners
  // que só leem o cabeçalho antigo.
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  {
    key: "Content-Security-Policy",
    // Single string — same pattern as working 4tentos config
    value:
      "default-src 'self'; " +
      "script-src 'self' 'unsafe-eval' 'unsafe-inline' *.googletagmanager.com *.google-analytics.com *.analytics.google.com *.googleadservices.com *.doubleclick.net *.facebook.com *.facebook.net; " +
      "style-src 'self' 'unsafe-inline' fonts.googleapis.com; " +
      "img-src 'self' data: https:; " +
      "font-src 'self' fonts.gstatic.com data:; " +
      "connect-src 'self' *.supabase.co *.supabase.in *.googletagmanager.com *.google-analytics.com analytics.google.com *.googleadservices.com www.google.com *.google.com.br *.doubleclick.net *.facebook.net; " +
      "frame-src 'self' https://www.youtube.com https://www.youtube-nocookie.com https://www.facebook.com; " +
      "frame-ancestors 'self';",
  },
];

const nextConfig = {
  poweredByHeader: false,

  images: {
    // A cota de otimizacao de imagem da Vercel se esgotou e toda transformacao
    // nova passou a responder 402 (OPTIMIZED_IMAGE_REQUEST_PAYMENT_REQUIRED).
    //
    // Por isso o next/image usa um loader proprio (lib/image-loader.ts), que nao
    // passa por /_next/image e nao consome cota:
    // - assets de marca (/public/novo) → variantes pre-geradas em /novo/r
    //   (scripts/optimize-novo-responsive.mjs);
    // - imagens do bucket do Supabase → rota /img/<largura>/<caminho> (Sharp).
    loader: "custom",
    loaderFile: "./lib/image-loader.ts",

    remotePatterns: [
      { protocol: "https", hostname: "*.supabase.co" },
      { protocol: "https", hostname: "*.supabase.in" },
      { protocol: "https", hostname: "img.youtube.com" },
    ],
    // Mesmas larguras aceitas pela rota /img e geradas para /novo/r.
    deviceSizes: [480, 640, 828, 1080, 1440, 1920],
    imageSizes: [96, 160, 256, 384],
  },

  transpilePackages: ["lucide-react"],
  modularizeImports: {
    "lucide-react": {
      transform: "lucide-react/dist/esm/icons/{{kebabCase member}}",
    },
  },

  // Alvo de build = navegadores atuais (browserslist no package.json). O Next 14
  // ainda embute no bundle principal polyfills de Array.at/flat, Object.fromEntries/
  // hasOwn, String.trimStart/trimEnd etc., que todos esses navegadores ja trazem
  // nativos — trocados por modulo vazio no cliente.
  webpack(config, { isServer }) {
    if (!isServer) {
      const polyfills = require.resolve("next/dist/build/polyfills/polyfill-module");
      config.resolve.alias[polyfills] = false;
      config.resolve.alias[polyfills.replace(/.js$/, "")] = false;
    }
    return config;
  },

  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Assets de marca (/public/novo) — mudam só em deploy → cache forte com revalidação.
      {
        source: "/novo/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
        ],
      },
      // Variantes responsivas (/public/novo/r) — o nome leva o hash do conteúdo,
      // então nunca mudam: 1 ano, imutável. Vem depois da regra acima para prevalecer.
      {
        source: "/novo/r/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Fontes self-hosted — praticamente imutáveis.
      {
        source: "/fonts/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
        ],
      },
      // Favicon.
      {
        source: "/icon.png",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000" },
        ],
      },
    ];
  },
};

export default nextConfig;
