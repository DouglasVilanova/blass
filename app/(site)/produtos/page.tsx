import { Suspense } from "react";
import Link from "next/link";
import { getCategories, getProducts } from "@/lib/db";
import type { Product } from "@/lib/types";
import ProductCard from "@/components/site/ProductCard";
import ProductFilters, { MobileSearch } from "@/components/site/ProductFilters";
import CatalogPanels from "@/components/site/CatalogPanels";
import SortSelect from "@/components/site/SortSelect";
import { getAdminEmail } from "@/lib/session-server";
import { getSettings } from "@/lib/settings";
import { parseAttrParams, matchesAttrSelection } from "@/lib/attributes";
import { MOBILE_SEARCH_INPUT } from "@/components/site/mobileSearchStyle";
import { normalizeSearch } from "@/lib/search";
import { LayoutGrid, List, Search } from "lucide-react";

export const revalidate = 0;
export const metadata = {
  title: "Produtos",
  description:
    "Catálogo Blass: iluminação para móveis, fitas e perfis de LED, puxadores e componentes — design, tecnologia e qualidade.",
  alternates: { canonical: "/produtos" },
};

// Fotos padrão dos painéis de categoria (nível 1) — usadas quando a categoria
// não tem imagem própria definida no painel (/gestao/categorias).
const DEFAULT_CAT_IMAGES: Record<string, string> = {
  iluminacao: "/novo/cat-iluminacao-on.webp",
  componentes: "/novo/cat-componentes-on.webp",
};

type PageProps = {
  searchParams: {
    q?: string;
    cat?: string | string[];
    sub?: string | string[];
    attr?: string | string[];
    featured?: string;
    sort?: string;
    view?: string;
    all?: string;
  };
};

function arr(v: string | string[] | undefined): string[] {
  if (!v) return [];
  return Array.isArray(v) ? v : [v];
}

function filterProducts(products: Product[], sp: PageProps["searchParams"]): Product[] {
  let out = [...products];

  // Search
  if (sp.q) {
    const q = normalizeSearch(sp.q);
    out = out.filter((p) =>
      [p.name, p.code, p.shortDescription, p.description].some((t) => normalizeSearch(t).includes(q))
    );
  }

  // Category (pode ser múltipla — ex: acessórios de iluminação E componentes)
  const cats = arr(sp.cat);
  if (cats.length > 0) out = out.filter((p) => cats.includes(p.category));

  // Subcategories
  const subs = arr(sp.sub);
  if (subs.length > 0) out = out.filter((p) => p.subcategory && subs.includes(p.subcategory));

  // Características: mesmo grupo = OU, grupos diferentes = E
  const attrSel = parseAttrParams(arr(sp.attr));
  if (attrSel.size > 0) out = out.filter((p) => matchesAttrSelection(p, attrSel));

  // Featured
  if (sp.featured === "1") out = out.filter((p) => p.featured);

  // Sort
  switch (sp.sort) {
    case "az":
      out.sort((a, b) => a.name.localeCompare(b.name, "pt"));
      break;
    case "za":
      out.sort((a, b) => b.name.localeCompare(a.name, "pt"));
      break;
    case "featured":
      out.sort((a, b) => (b.featured ? 1 : 0) - (a.featured ? 1 : 0));
      break;
    default: // newest
      out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  return out;
}

export default async function ProductsPage({ searchParams }: PageProps) {
  const [allProducts, categories, adminEmail, settings] = await Promise.all([
    getProducts(true), // published only
    getCategories(),
    getAdminEmail(),
    getSettings(),
  ]);
  const isAdmin = !!adminEmail;
  const cat = settings.catalogo;

  const filtered = filterProducts(allProducts, searchParams);
  const attrSelection = parseAttrParams(arr(searchParams.attr));

  const catMap = Object.fromEntries(categories.map((c) => [c.slug, c]));
  const view = searchParams.view ?? "grid";

  const catList = arr(searchParams.cat);
  const subList = arr(searchParams.sub);
  const isAcessorios = subList.includes("acessorios");
  const activeCatName = isAcessorios
    ? "Acessórios"
    : catList.length === 1
    ? categories.find((c) => c.slug === catList[0])?.name
    : null;

  // ── Intro em painéis fotográficos ─────────────────────────────
  // Sem nenhum filtro → nível 1 (categorias). Só categoria (sem sub/busca/
  // destaque/attr e sem ?all=1) → nível 2 (subcategorias da categoria).
  const visibleCategories = categories.filter((c) => c.slug !== "acessorios");
  const hasOtherFilters =
    !!searchParams.q || subList.length > 0 || arr(searchParams.attr).length > 0 || searchParams.featured === "1";
  const showIntro = !hasOtherFilters && catList.length === 0 && searchParams.all !== "1";
  const introCat =
    !hasOtherFilters && catList.length === 1 && searchParams.all !== "1"
      ? visibleCategories.find((c) => c.slug === catList[0])
      : undefined;
  const showSubPanels = !!introCat && introCat.subcategories.length > 0;

  if (showIntro || showSubPanels) {
    const panels = showIntro
      ? visibleCategories.map((c) => ({
          label: c.name,
          href: `/produtos?cat=${c.slug}`,
          image: c.image ?? DEFAULT_CAT_IMAGES[c.slug],
        }))
      : introCat!.subcategories.map((s) => ({
          label: s.name,
          href: `/produtos?cat=${introCat!.slug}&sub=${s.slug}`,
          image: s.image,
        }));

    return (
      <div className="produtos-page bg-cream min-h-screen text-brown">
        <div className="bg-brown text-cream-light py-10">
          <div className="mx-auto max-w-7xl px-6">
            <div className="text-xs tracking-widest text-orange mb-1">{cat.tag}</div>
            <h1 className="font-exo font-bold text-4xl">{showIntro ? cat.title : introCat!.name}</h1>
            <p className="text-cream-light/60 text-sm mt-2">
              {showIntro ? cat.subtitle : "Escolha uma linha para ver os produtos."}
            </p>
          </div>
        </div>

        <div className="mx-auto max-w-7xl px-6 py-10 space-y-8">
          {!showIntro && (
            <Link href="/produtos" className="inline-block text-xs tracking-widest text-orange hover:underline">
              ← TODAS AS CATEGORIAS
            </Link>
          )}

          {/* Celular: busca direto da entrada do catálogo (leva à lista de produtos) */}
          <form action="/produtos" className="relative lg:hidden">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brown/40" />
            <input
              type="search"
              name="q"
              required
              enterKeyHint="search"
              aria-label="Buscar produto"
              placeholder="Nome do produto…"
              className={MOBILE_SEARCH_INPUT}
            />
          </form>

          <CatalogPanels panels={panels} tall={showIntro} />

          <div className="text-center">
            <Link
              href={showIntro ? "/produtos?all=1" : `/produtos?cat=${introCat!.slug}&all=1`}
              className="inline-flex items-center rounded-full border border-orange text-brown hover:bg-orange hover:text-white px-6 py-2.5 text-sm transition-colors"
            >
              Ver todos os produtos {showIntro ? "" : `de ${introCat!.name}`}
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="produtos-page bg-cream min-h-screen text-brown">
      {/* Page header */}
      <div className="bg-brown text-cream-light py-10">
        <div className="mx-auto max-w-7xl px-6">
          <div className="text-xs tracking-widest text-orange mb-1">{cat.tag}</div>
          <h1 className="font-exo font-bold text-4xl">
            {activeCatName ?? cat.title}
          </h1>
          <p className="text-cream-light/60 text-sm mt-2">
            {cat.subtitle}
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex gap-8 items-start">

          {/* Sidebar filters — desktop */}
          <div className="hidden lg:block w-64 flex-shrink-0 sticky top-4">
            <Suspense>
              <ProductFilters
                categories={categories}
                total={allProducts.length}
                filtered={filtered.length}
              />
            </Suspense>
          </div>

          {/* Products area */}
          <div className="flex-1 min-w-0">

            {/* Toolbar */}
            <div className="flex items-center justify-between mb-6 flex-wrap gap-3">
              <div className="text-sm text-brown/60">
                <span className="font-semibold text-brown">{filtered.length}</span> produto{filtered.length !== 1 ? "s" : ""}
                {searchParams.q && (
                  <span> para "<em>{searchParams.q}</em>"</span>
                )}
              </div>

              {/* Ordenar — canto superior direito */}
              <Suspense>
                <SortSelect />
              </Suspense>
            </div>

            {/* Active filter pills */}
            <div className="mb-6">
              <div className="flex flex-wrap gap-2">
                {arr(searchParams.sub).map((s) => {
                  const cat = categories.find((c) => c.slug === searchParams.cat);
                  const sub = cat?.subcategories.find((sc) => sc.slug === s);
                  return (
                    <span key={s} className="flex items-center gap-1 text-xs bg-orange/10 text-orange px-2 py-1 border border-orange/30">
                      {sub?.name ?? s}
                    </span>
                  );
                })}
                {[...attrSelection.entries()].flatMap(([name, vals]) =>
                  vals.map((v) => (
                    <span key={`${name}:${v}`} className="flex items-center gap-1 text-xs bg-brown/10 text-brown px-2 py-1">
                      <span className="text-brown/50">{name}:</span> {v}
                    </span>
                  ))
                )}
              </div>
            </div>

            {/* Mobile filters (horizontal scroll) */}
            <div className="lg:hidden mb-6 space-y-3">
              <Suspense>
                <MobileSearch />
                <MobileFilters categories={categories} searchParams={searchParams} />
              </Suspense>
            </div>

            {/* Grid or empty */}
            {filtered.length === 0 ? (
              <div className="py-24 text-center">
                <div className="font-exo font-bold text-3xl text-brown/30">Nenhum produto encontrado</div>
                <p className="text-sm text-brown/50 mt-2">Tente outros filtros.</p>
              </div>
            ) : (
              <div className={`grid gap-4 ${view === "list" ? "grid-cols-1" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
                {filtered.map((p) => (
                  <ProductCard key={p.id} product={p} category={catMap[p.category]} isAdmin={isAdmin} />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// Mobile: horizontal chip scroll for categories
function MobileFilters({ categories, searchParams }: { categories: any[]; searchParams: any }) {
  // Trocar de categoria mantém a busca, como na barra lateral do desktop
  const q = searchParams.q ? encodeURIComponent(searchParams.q) : "";
  return (
    <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-hide">
      <a
        href={q ? `/produtos?q=${q}` : "/produtos"}
        className={`flex-shrink-0 text-xs px-3 py-1.5 border whitespace-nowrap ${!searchParams.cat ? "bg-orange text-white border-orange" : "bg-white text-brown border-brown/20"}`}
      >
        Todas
      </a>
      {categories.map((c: any) => (
        <a
          key={c.slug}
          href={`/produtos?cat=${c.slug}${q ? `&q=${q}` : ""}`}
          className={`flex-shrink-0 text-xs px-3 py-1.5 border whitespace-nowrap ${searchParams.cat === c.slug ? "bg-orange text-white border-orange" : "bg-white text-brown border-brown/20"}`}
        >
          {c.name}
        </a>
      ))}
    </div>
  );
}
