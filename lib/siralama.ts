// Programdaki bütün listelerde aynı sıra: en yeni tarih en üstte, tarihsizler en altta; aynı tarihte büyük numara üstte.
const metin = (x: unknown) => String(x ?? "").trim();
const buyukUstte = (a: unknown, b: unknown) => { const x = metin(a), y = metin(b); return !x || !y ? (x ? -1 : y ? 1 : 0) : y.localeCompare(x, "tr", { numeric: true }); };
export function yeniUstte<T>(liste: readonly T[], ...alanlar: ((x: T) => unknown)[]): T[] {
  return [...liste].sort((a, b) => { for (const f of alanlar) { const c = buyukUstte(f(a), f(b)); if (c) return c; } return 0; });
}
/** Üretim kayıtları: bağlı siparişin tarihine, sonra üretim numarasına göre. */
export const uretimYeniUstte = <T extends { uretim_no?: string | null; order?: { siparis_tarihi?: string | null } | null }>(l: readonly T[]) => yeniUstte(l, (x) => x.order?.siparis_tarihi, (x) => x.uretim_no);
