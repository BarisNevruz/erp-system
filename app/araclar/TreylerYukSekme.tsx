"use client";

import { useRef } from "react";
import { imzaEkle } from "@/lib/imza";

// Treyler Yük ve Şasi Analizi (dingil ve king pimi yükü, şasi gerilmesi, kaynak, yük bağlama): tek dosyalık program (public/treyler-yuk-hesabi.html) olarak çalışır.
// Kaynak kodu: gelistirme/treyler-yuk (npm run derle).
// Girdiler programın kendi belleğinde (bu tarayıcıda) saklanır; veritabanına yazmaz.
export default function TreylerYukSekme() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  return (
    <section className="p-2 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h1 className="text-base font-bold text-slate-900 mr-2">Treyler Yük ve Şasi Analizi</h1>
        <a
          href="/treyler-yuk-hesabi.html"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-xs font-semibold text-blue-700 hover:underline"
        >
          Yeni sekmede aç ↗
        </a>
      </div>
      <iframe
        ref={frameRef}
        src="/treyler-yuk-hesabi.html"
        title="Treyler Yük ve Şasi Analizi"
        onLoad={() => imzaEkle(frameRef.current?.contentDocument)}
        className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
        style={{ minHeight: "calc(100vh - 10.5rem)" }}
      />
    </section>
  );
}
