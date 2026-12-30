"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { startTableFilters } from "@/lib/table-filters";
import { useYetki } from "@/lib/yetki-istemci";

/**
 * Araçlar'daki programlar iframe içinde çalışır. Dıştaki sayfayı yazdırmak programın yalnız ekranda görünen
 * kısmını verir; bu yüzden açık programın kendi çıktısı alınır:
 *  1) program window.erpIndir tanımlamışsa o çağrılır (indirme penceresi),
 *  2) yoksa programın kendi PDF düğmesine basılır (raporu o hazırlar),
 *  3) o da yoksa programın belgesi baştan sona yazdırılır.
 */
function sayfayiIndir() {
  const cerceve = [...document.querySelectorAll<HTMLIFrameElement>("iframe")].find((f) => f.getClientRects().length > 0 && f.offsetHeight > 200);
  try {
    const w = cerceve?.contentWindow as (Window & { erpIndir?: () => void }) | null | undefined;
    const d = cerceve?.contentDocument;
    if (w && d?.body) {
      if (typeof w.erpIndir === "function") return w.erpIndir();
      const dugme = [...d.querySelectorAll<HTMLButtonElement>("button")].find((b) => !b.disabled && /pdf/i.test(b.textContent || "") && (b.textContent || "").trim().length < 30);
      if (dugme) return dugme.click();
      w.focus();
      return w.print();
    }
  } catch {
    // Başka kaynaktan gelen çerçeveye erişilemez: sayfanın kendisi yazdırılır.
  }
  window.print();
}

// Tüm sayfalardaki tablolara sayfalama, sabit başlık ile (yetkiye göre) sütun filtresi ve Excel/PDF indirme ekler.
// Ayrıca (yalnız indirme yetkisi olanlara) sağ altta "Sayfayı PDF indir" düğmesi gösterir.
export default function TableFilters() {
  const pathname = usePathname();
  const yetki = useYetki();
  const [anahtar, setAnahtar] = useState("");

  // Yetki listesi değişince tablolar yeniden kurulur.
  const imza = ["disa_aktar", "liste_suz"].map((k) => (yetki.var(k) ? "1" : "0")).join("") + (yetki.hazir ? "h" : "b");
  useEffect(() => {
    setAnahtar(imza);
  }, [imza]);

  useEffect(() => {
    return startTableFilters();
  }, [pathname, anahtar]);

  if (pathname === "/login" || pathname === "/logout") return null;
  if (!yetki.var("disa_aktar")) return null;

  return (
    <button
      type="button"
      data-tf-noprint="1"
      onClick={sayfayiIndir}
      title="Bu sayfayı PDF olarak alır. Yazdırma penceresi açılırsa 'PDF olarak kaydet' seçin"
      className="fixed bottom-4 right-4 max-md:bottom-3 max-md:right-3 z-50 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm max-md:text-xs font-semibold px-4 py-3 max-md:px-3 max-md:py-2 shadow-lg"
    >
      Sayfayı PDF indir
    </button>
  );
}
