"use client";
// Tarayıcı tarafı yetki bilgisi. Asıl koruma sunucudadır (/api/db ve API uçları); burası düğmeleri gizler ve indirmeleri durdurur.
// Yetki bilgisi gelene kadar hiçbir yetki yok sayılır (en kısıtlı durum).
import { useEffect, useState } from "react";
import { getSession } from "next-auth/react";

let yetkiler: Set<string> | null = null;
let sonYukleme = 0;
let bekleyen: Promise<void> | null = null;
const OLAY = "erp-yetki-degisti";
const YENILEME_MS = 30_000;

export function yetkileriYukle(zorla = false): Promise<void> {
  if (!zorla && yetkiler && Date.now() - sonYukleme < YENILEME_MS) return Promise.resolve();
  if (bekleyen) return bekleyen;
  bekleyen = getSession()
    .then((s: any) => {
      const yeni = new Set<string>(Array.isArray(s?.yetkiler) ? s.yetkiler : []);
      const degisti = !yetkiler || yeni.size !== yetkiler.size || [...yeni].some((k) => !yetkiler!.has(k));
      yetkiler = yeni;
      sonYukleme = Date.now();
      if (typeof document !== "undefined") {
        document.body?.classList.toggle("yazdirma-yasak", !yeni.has("disa_aktar"));
      }
      if (degisti && typeof window !== "undefined") window.dispatchEvent(new Event(OLAY));
    })
    .catch(() => {
      /* ağ hatasında önceki değer korunur */
    })
    .finally(() => {
      bekleyen = null;
    });
  return bekleyen;
}

export function yetkiVarMi(anahtar: string): boolean {
  return !!yetkiler && yetkiler.has(anahtar);
}

export function yetkiHazirMi(): boolean {
  return yetkiler !== null;
}

export function yetkiDinle(fn: () => void): () => void {
  window.addEventListener(OLAY, fn);
  return () => window.removeEventListener(OLAY, fn);
}

/** Bileşenlerde kullanılır: const { var: izin, hazir } = useYetki(); izin("veri_yaz") */
export function useYetki() {
  const [, say] = useState(0);
  useEffect(() => {
    const kapat = yetkiDinle(() => say((n) => n + 1));
    void yetkileriYukle().then(() => say((n) => n + 1));
    return kapat;
  }, []);
  return { hazir: yetkiHazirMi(), var: yetkiVarMi };
}

/** Dışa aktarma işlevlerinin başında çağrılır: yetki yoksa false döner ve uyarır. */
export function disaAktarmaIzni(): boolean {
  if (yetkiVarMi("disa_aktar")) return true;
  if (typeof window !== "undefined") window.alert("Excel, PDF veya PowerPoint indirme yetkiniz yok.");
  return false;
}
