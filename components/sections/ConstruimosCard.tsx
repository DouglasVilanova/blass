import Image from "next/image";
import type { SiteLayouts } from "@/lib/types";
import Reveal from "@/components/Reveal";

type Layout = SiteLayouts["construimos"];

/**
 * Card do bloco "A Blass que construímos" — camadas posicionáveis:
 * prédio (com zoom) e brilho. Usado tanto no site quanto no editor
 * do painel, garantindo que o preview seja idêntico ao resultado final.
 * `animate` liga as animações de entrada (desligado no editor).
 */
export default function ConstruimosCard({ layout, animate = true }: { layout: Layout; animate?: boolean }) {
  const { predioZoom, brilho } = layout;

  const layerStyle = (l: { x: number; y: number; w: number }): React.CSSProperties => ({
    position: "absolute",
    left: `${l.x}%`,
    top: `${l.y}%`,
    width: `${l.w}%`,
    transform: "translate(-50%, -50%)",
  });

  // Prédio (card com borda degradê)
  const card = (
    <div className="rounded-[30px] p-[3px] bg-gradient-to-br from-[#BB581D] via-[#BB581D]/70 to-[#BB581D]/20 shadow-2xl shadow-black/40">
      <div className="rounded-[27px] overflow-hidden relative">
        <Image
          src="/novo/predio.webp"
          alt="Pavilhão da Blass em Flores da Cunha"
          width={1500}
          height={780}
          sizes={`(min-width: 1280px) ${Math.round(570 * predioZoom)}px, (min-width: 1024px) ${Math.round(50 * predioZoom)}vw, ${Math.round(100 * predioZoom)}vw`}
          className="w-full h-auto block origin-center"
          // aspect-ratio = proporção do original: as variantes menores arredondam a altura em 1px
          style={{ transform: `scale(${predioZoom})`, aspectRatio: "1500 / 780" }}
        />
        <div
          aria-hidden
          className="absolute inset-0 pointer-events-none rounded-[27px]"
          style={{ boxShadow: "inset 0 0 55px 12px rgba(20,11,5,0.7)" }}
        />
      </div>
    </div>
  );

  // Brilho (só md+ pra não bagunçar no mobile)
  const layers = (
    <Image
      src="/novo/brilho.webp"
      alt=""
      aria-hidden
      width={1400}
      height={681}
      sizes={`(min-width: 1280px) ${Math.round(brilho.w * 5.8)}px, (min-width: 1024px) ${Math.round(brilho.w / 2)}vw, ${brilho.w}vw`}
      className="hidden md:block pointer-events-none mix-blend-screen z-10"
      style={{ ...layerStyle(brilho), height: "auto", aspectRatio: "1400 / 681" }}
    />
  );

  return (
    <div className="relative">
      {/* Prédio entra deslizando da esquerda (distância longa) */}
      {animate ? <Reveal variant="left-far">{card}</Reveal> : card}

      {/* Brilho sobe de baixo (distância longa) */}
      {animate ? (
        <Reveal variant="up-far" delay={250} className="absolute inset-0 pointer-events-none">
          {layers}
        </Reveal>
      ) : (
        <div className="absolute inset-0 pointer-events-none">{layers}</div>
      )}
    </div>
  );
}
