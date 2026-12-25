"use client";

import { useRef } from "react";
import { imzaEkle } from "@/lib/imza";

// Treyler Piston Hesabı: tek dosyalık program olduğu gibi (public/treyler-piston-hesabi.html) çalışır.
// Girdiler programın kendi belleğinde (bu tarayıcıda) saklanır; veritabanına yazmaz.
export default function PistonSekme() {
  const frameRef = useRef<HTMLIFrameElement>(null);
  return (
    <section className="p-2 flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 px-1">
        <h1 className="text-base font-bold text-slate-900 mr-2">Treyler Piston Hesabı</h1>
        <a
          href="/treyler-piston-hesabi.html"
          target="_blank"
          rel="noopener noreferrer"
          className="ml-auto text-xs font-semibold text-blue-700 hover:underline"
        >
          Yeni sekmede aç ↗
        </a>
      </div>
      <iframe
        ref={frameRef}
        src="/treyler-piston-hesabi.html"
        title="Treyler Piston Hesabı"
        onLoad={() => imzaEkle(frameRef.current?.contentDocument)}
        className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
        style={{ minHeight: "calc(100vh - 10.5rem)" }}
      />
    </section>
  );
}
