"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { startTableFilters } from "@/lib/table-filters";
import { useYetki } from "@/lib/yetki-istemci";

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
      onClick={() => window.print()}
      title="Bu sayfayı PDF olarak kaydetmek için yazdırma penceresinde 'PDF olarak kaydet' seçin"
      className="fixed bottom-4 right-4 z-50 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-sm font-semibold px-4 py-3 shadow-lg"
    >
      Sayfayı PDF indir
    </button>
  );
}
