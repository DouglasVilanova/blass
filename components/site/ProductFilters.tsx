"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Search, X, SlidersHorizontal } from "lucide-react";
import type { Category } from "@/lib/types";
import { MOBILE_SEARCH_INPUT } from "./mobileSearchStyle";

/** Espera após a última tecla antes de buscar no servidor. */
const SEARCH_DELAY_MS = 250;

type Props = {
  categories: Category[];
  total: number;
  filtered: number;
};

/** Estado do campo de busca, compartilhado pela barra lateral (desktop) e pelo campo do celular. */
function useProductSearch() {
  const router = useRouter();
  const sp = useSearchParams();
  const q = sp.get("q") ?? "";

  // O campo mostra o texto local na hora; a URL (e a busca no servidor) só acompanha
  // quando a digitação para. Amarrar o campo à URL fazia cada letra esperar o servidor
  // e digitar rápido perdia letras.
  const [text, setText] = useState(q);
  const inputRef = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  // Último destino pedido — a URL só muda quando o servidor responde, então um filtro
  // clicado logo antes/depois de digitar não pode partir da URL antiga.
  const target = useRef(sp.toString());

  useEffect(() => {
    target.current = sp.toString();
  }, [sp]);

  // URL mudou por fora (voltar do navegador, link): atualiza o campo, menos durante a digitação.
  useEffect(() => {
    if (document.activeElement !== inputRef.current) setText(q);
  }, [q]);

  useEffect(() => () => clearTimeout(timer.current), []);

  /** Parâmetros atuais já com o texto do campo, mesmo que a busca ainda não tenha disparado. */
  const currentParams = useCallback((value: string) => {
    clearTimeout(timer.current);
    const params = new URLSearchParams(target.current);
    if (value.trim()) params.set("q", value.trim());
    else params.delete("q");
    return params;
  }, []);

  const go = useCallback(
    (params: URLSearchParams, mode: "push" | "replace" = "push") => {
      target.current = params.toString();
      router[mode](`/produtos?${params.toString()}`, { scroll: false });
    },
    [router]
  );

  const search = (value: string) => {
    const params = currentParams(value);
    // Apagar a busca quando ela era o único filtro levaria aos painéis de categoria,
    // sumindo com o campo no meio da digitação — mantém a lista completa.
    if (!params.has("q") && !params.has("sub") && !params.has("attr") && !params.has("featured")) {
      params.set("all", "1");
    }
    if (params.toString() !== target.current) go(params, "replace");
  };

  const onType = (value: string) => {
    setText(value);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(value), SEARCH_DELAY_MS);
  };

  const reset = () => {
    clearTimeout(timer.current);
    setText("");
    target.current = "";
    router.push("/produtos", { scroll: false });
  };

  return { sp, q, text, inputRef, currentParams, go, search, onType, reset };
}

/** Campo de busca do celular, onde a barra lateral de filtros não aparece. */
export function MobileSearch() {
  const { text, inputRef, search, onType } = useProductSearch();
  return (
    <div className="relative">
      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brown/40" />
      <input
        ref={inputRef}
        type="search"
        enterKeyHint="search"
        aria-label="Buscar produto"
        value={text}
        onChange={(e) => onType(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== "Enter") return;
          search(text);
          e.currentTarget.blur(); // fecha o teclado para mostrar o resultado
        }}
        placeholder="Nome do produto…"
        className={MOBILE_SEARCH_INPUT}
      />
    </div>
  );
}

export default function ProductFilters({ categories, total, filtered }: Props) {
  const { sp, q, text, inputRef, currentParams, go, search, onType, reset: clearAll } = useProductSearch();

  const cats = sp.getAll("cat");
  const subs = sp.getAll("sub");
  const attrs = sp.getAll("attr");
  const featured = sp.get("featured") === "1";
  // "Acessórios" não é categoria real — é a subcategoria "acessorios" de iluminação/componentes
  const isAcessorios = subs.includes("acessorios");

  const set = useCallback(
    (key: string, value: string | null) => {
      const params = currentParams(text);
      if (value === null || value === "") {
        params.delete(key);
      } else {
        params.set(key, value);
      }
      // Reset subcategory when category changes
      if (key === "cat") params.delete("sub");
      go(params);
    },
    [text, currentParams, go]
  );

  const toggleMulti = useCallback(
    (key: string, value: string) => {
      const params = currentParams(text);
      const existing = params.getAll(key);
      if (existing.includes(value)) {
        params.delete(key);
        existing.filter((v) => v !== value).forEach((v) => params.append(key, v));
      } else {
        params.append(key, value);
      }
      go(params);
    },
    [text, currentParams, go]
  );

  const hasFilters = q || cats.length || subs.length || attrs.length || featured;

  // Categoria "acessorios" é escondida da lista (vira o item especial "Acessórios")
  const visibleCats = categories.filter((c) => c.slug !== "acessorios");
  const selectedCat = !isAcessorios && cats.length === 1 ? categories.find((c) => c.slug === cats[0]) : null;

  // "Todas" — limpa categoria e modo acessórios
  const showAll = () => {
    const params = currentParams(text);
    params.delete("cat");
    params.delete("sub");
    go(params);
  };

  // Ativa o modo Acessórios (sub=acessorios, sem categoria fixa)
  const activateAcessorios = () => {
    const params = currentParams(text);
    params.delete("cat");
    params.delete("sub");
    params.set("sub", "acessorios");
    go(params);
  };

  return (
    <aside className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-brown font-semibold">
          <SlidersHorizontal className="w-4 h-4" />
          Filtros
        </div>
        {hasFilters && (
          <button onClick={clearAll} className="text-xs text-orange hover:underline flex items-center gap-1">
            <X className="w-3 h-3" /> Limpar
          </button>
        )}
      </div>

      {/* Count */}
      <div className="text-xs text-brown/50">
        {filtered === total ? `${total} produtos` : `${filtered} de ${total} produtos`}
      </div>

      {/* Busca */}
      <div className="space-y-2">
        <label className="text-xs tracking-widest text-brown/60 font-semibold uppercase">Buscar</label>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-brown/40" />
          <input
            ref={inputRef}
            type="search"
            value={text}
            onChange={(e) => onType(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && search(text)}
            placeholder="Nome do produto…"
            className="w-full pl-9 pr-3 py-2 border border-brown/20 bg-white text-brown text-sm placeholder:text-brown/40 focus:outline-none focus:border-orange"
          />
        </div>
      </div>

      {/* Categorias */}
      <div className="space-y-2">
        <label className="text-xs tracking-widest text-brown/60 font-semibold uppercase">Categoria</label>
        <div className="space-y-1">
          <FilterChip label="Todas" active={!isAcessorios && cats.length === 0} onClick={showAll} />
          {visibleCats.map((c) => (
            <FilterChip
              key={c.slug}
              label={c.name}
              active={!isAcessorios && cats.includes(c.slug)}
              onClick={() => set("cat", !isAcessorios && cats.includes(c.slug) && cats.length === 1 ? null : c.slug)}
            />
          ))}
          <FilterChip label="Acessórios" active={isAcessorios} onClick={activateAcessorios} />
        </div>

        {/* Acessórios de: escolha a(s) categoria(s)-mãe */}
        {isAcessorios && (
          <div className="space-y-1 pl-2 border-l-2 border-orange/30 pt-2">
            <div className="text-[11px] tracking-wide text-brown/50 mb-1">Acessórios de:</div>
            {visibleCats.map((c) => (
              <label key={c.slug} className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={cats.includes(c.slug)}
                  onChange={() => toggleMulti("cat", c.slug)}
                  className="w-3.5 h-3.5 accent-orange"
                />
                <span className={`text-sm transition-colors ${cats.includes(c.slug) ? "text-orange font-medium" : "text-brown/70 group-hover:text-brown"}`}>
                  {c.name}
                </span>
              </label>
            ))}
          </div>
        )}
      </div>

      {/* Subcategorias */}
      {selectedCat && selectedCat.subcategories.length > 0 && (
        <div className="space-y-2">
          <label className="text-xs tracking-widest text-brown/60 font-semibold uppercase">
            {selectedCat.name}
          </label>
          <div className="space-y-1 pl-2 border-l-2 border-orange/30">
            {selectedCat.subcategories.map((sc) => (
              <label key={sc.slug} className="flex items-center gap-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={subs.includes(sc.slug)}
                  onChange={() => toggleMulti("sub", sc.slug)}
                  className="w-3.5 h-3.5 accent-orange"
                />
                <span className={`text-sm transition-colors ${subs.includes(sc.slug) ? "text-orange font-medium" : "text-brown/70 group-hover:text-brown"}`}>
                  {sc.name}
                </span>
              </label>
            ))}
          </div>
        </div>
      )}

      {/* Destaques */}
      <label className="flex items-center gap-3 cursor-pointer">
        <input
          type="checkbox"
          checked={featured}
          onChange={() => set("featured", featured ? null : "1")}
          className="w-4 h-4 accent-orange"
        />
        <span className="text-sm text-brown">Só destaques</span>
      </label>
    </aside>
  );
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  count?: number;
}) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left text-sm px-3 py-1.5 transition-colors ${
        active
          ? "bg-orange text-white font-medium"
          : "text-brown/70 hover:text-orange hover:bg-cream"
      }`}
    >
      {label}
    </button>
  );
}
