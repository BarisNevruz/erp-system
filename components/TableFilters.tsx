"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { startTableFilters } from "@/lib/table-filters";

// Tüm sayfalardaki tablolara sütun bazlı filtre, sabit başlık ve Excel/PDF indirme ekler.
// Ayrıca her sayfada sağ altta "Sayfayı PDF indir" düğmesi gösterir.
export default function TableFilters() {
  const pathname = usePathname();

  useEffect(() => {
    return startTableFilters();
  }, [pathname]);

  if (pathname === "/login" || pathname === "/logout") return null;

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
