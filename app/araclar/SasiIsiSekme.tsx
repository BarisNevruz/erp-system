"use client";

import { useRef } from "react";
import { imzaEkle } from "@/lib/imza";

// Şasi Isıyla Düzeltme (tek kiriş ve komple dorse şasisi): tek dosyalık program (public/sasi-isiyla-duzeltme.html) olarak çalışır.
// Girdiler programın kendi belleğinde (bu tarayıcıda) saklanır; veritabanına yazmaz.
export default function SasiIsiSekme() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  return (
    <section className="p-2 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h1 className="text-base font-bold text-slate-900 mr-2">Şasi Isıyla Düzeltme</h1>
        <a
          href="/sasi-isiyla-duzeltme.html"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-xs font-semibold text-blue-700 hover:underline"
        >
          Yeni sekmede aç ↗
        </a>
      </div>
      <iframe
        ref={frameRef}
        src="/sasi-isiyla-duzeltme.html"
        title="Şasi Isıyla Düzeltme"
        onLoad={() => imzaEkle(frameRef.current?.contentDocument)}
        className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
        style={{ minHeight: "calc(100vh - 10.5rem)" }}
      />
    </section>
  );
}
