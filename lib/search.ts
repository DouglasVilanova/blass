/** Texto para comparação de busca: minúsculo e sem acentos ("Luminária" → "luminaria"). */
export function normalizeSearch(text: string | null | undefined): string {
  return (text ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}
