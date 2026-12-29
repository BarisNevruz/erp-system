"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

/** Ana Sayfa'nın üst sekmeleri: Dashboard ve Program Kullanımı. */
export default function AnaSayfaSekmeleri() {
  const yol = usePathname();
  return (
    <nav aria-label="Ana sayfa sekmeleri" data-tf-noprint="1" className="flex gap-1 mb-3">
      {[
        ["/dashboard", "📊 ERP Dashboard"],
        ["/kullanim", "📖 Program Kullanımı"],
      ].map(([h, ad]) => (
        <Link key={h} href={h} aria-current={yol === h ? "page" : undefined} className={`keep-size px-3 py-1 text-sm rounded-md border ${yol === h ? "border-blue-600 text-blue-700 bg-blue-50 font-semibold" : "border-slate-200 bg-white text-slate-700 hover:bg-slate-100"}`}>
          {ad}
        </Link>
      ))}
    </nav>
  );
}
