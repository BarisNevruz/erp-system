"use client";
// Oturum bilgisi tek yerden: aynı anda gelen istekler birleşir, sayfa geçişinde bilinen yetkilerle hemen çizilir, arkadan tazelenir.
// Asıl koruma sunucudadır (/api/db); burası yalnız ekranı hızlandırır. Erişim anahtarları saklanmaz.
import { getSession } from "next-auth/react";

export type OturumOzeti = { ad: string; rol: string; ms: boolean; yetkiler: string[] };
const ANAHTAR = "erp-oturum-ozeti", TAZE_MS = 30_000;
let son: OturumOzeti | null = null, zaman = 0, bekleyen: Promise<OturumOzeti | null> | null = null;

/** Yalnız bellekteki değer; ilk çizimde güvenle kullanılır. */
export const bellektekiOturum = () => son;
/** Bellekte yoksa bu sekmede en son görülen değer (sayfa yenilendiğinde). */
export function sonOturum(): OturumOzeti | null {
  if (son) return son;
  try {
    const o = JSON.parse(sessionStorage.getItem(ANAHTAR) || "null");
    return o && Array.isArray(o.yetkiler) ? o : null;
  } catch { return null; }
}
export function oturumUnut() {
  son = null; zaman = 0;
  try { sessionStorage.removeItem(ANAHTAR); } catch { /* depolama kapalı */ }
}
/** Ağ hatasında hata fırlatır; oturum yoksa null. */
export function oturumAl(zorla = false): Promise<OturumOzeti | null> {
  if (!zorla && son && Date.now() - zaman < TAZE_MS) return Promise.resolve(son);
  bekleyen ??= getSession().then((s: any) => {
    if (!s) { oturumUnut(); return null; }
    son = { ad: s.adSoyad || s.user?.name || "", rol: s.rol || "Görüntüleyici", ms: !!s.microsoftBagli, yetkiler: Array.isArray(s.yetkiler) ? s.yetkiler : [] };
    zaman = Date.now();
    try { sessionStorage.setItem(ANAHTAR, JSON.stringify(son)); } catch { /* depolama kapalı */ }
    return son;
  }).finally(() => { bekleyen = null; });
  return bekleyen;
}
export const ayniYetki = (a: string[] | null, b: string[]) => !!a && a.length === b.length && a.every((k) => b.includes(k));
