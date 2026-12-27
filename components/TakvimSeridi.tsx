"use client";

import { useEffect, useMemo, useState } from "react";
import { GUN_RENGI, gunAciklamasi, gunTuru, tarihMetni, tatilHaritasi, tatilleriGetir, type Tatil } from "@/lib/takvim";

const KISA = ["Paz", "Pzt", "Sal", "Çar", "Per", "Cum", "Cmt"];
const AYLAR = ["Oca", "Şub", "Mar", "Nis", "May", "Haz", "Tem", "Ağu", "Eyl", "Eki", "Kas", "Ara"];

/** Ortak tatil listesini okur; sayfalar gün türünü buradan sorar. */
export function useTatiller() {
  const [liste, setListe] = useState<Tatil[]>([]);
  const [hata, setHata] = useState("");
  useEffect(() => {
    let iptal = false;
    tatilleriGetir().then((r) => {
      if (iptal) return;
      setListe(r.veri);
      setHata(r.hata || "");
    });
    return () => {
      iptal = true;
    };
  }, []);
  const harita = useMemo(() => tatilHaritasi(liste), [liste]);
  return { liste, harita, hata };
}

/** Önümüzdeki 6 haftayı iş günü / hafta sonu / resmi tatil renkleriyle gösterir. */
export default function TakvimSeridi({ gun = 42 }: { gun?: number }) {
  const { harita, hata } = useTatiller();
  const [kayma, setKayma] = useState(0);
  const gunler = useMemo(() => {
    const b = new Date();
    b.setHours(0, 0, 0, 0);
    b.setDate(b.getDate() + kayma);
    return Array.from({ length: gun }, (_, i) => new Date(b.getFullYear(), b.getMonth(), b.getDate() + i));
  }, [gun, kayma]);
  const isGunu = gunler.filter((d) => ["is", "arife"].includes(gunTuru(tarihMetni(d), harita))).length;
  const sonraki = [...harita.values()].find((t) => t.tarih >= tarihMetni(new Date()));

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-sm text-slate-900" data-tf-noprint="1">
      <div className="flex flex-wrap items-center gap-2 mb-2 text-sm">
        <b>Çalışma takvimi</b>
        <span className="text-slate-600">
          {gun} günde {isGunu} iş günü, {gun - isGunu} tatil günü
        </span>
        {sonraki && (
          <span className="text-red-700">
            Sıradaki resmi tatil: {sonraki.tarih.split("-").reverse().join(".")} {sonraki.aciklama}
          </span>
        )}
        <span className="ml-auto flex gap-1">
          <button type="button" onClick={() => setKayma((k) => k - gun)} className="border border-slate-300 rounded-md px-2 py-0.5">
            ← Önceki
          </button>
          <button type="button" onClick={() => setKayma(0)} className="border border-slate-300 rounded-md px-2 py-0.5">
            Bugün
          </button>
          <button type="button" onClick={() => setKayma((k) => k + gun)} className="border border-slate-300 rounded-md px-2 py-0.5">
            Sonraki →
          </button>
        </span>
      </div>
      {hata && <p className="text-sm text-red-700">Tatiller okunamadı: {hata}</p>}
      <div className="grid gap-1" style={{ gridTemplateColumns: "repeat(auto-fill,minmax(46px,1fr))" }}>
        {gunler.map((d) => {
          const m = tarihMetni(d);
          return (
            <div key={m} title={`${d.toLocaleDateString("tr-TR")} · ${gunAciklamasi(m, harita)}`} className={`border rounded-md text-center leading-tight py-1 text-xs ${GUN_RENGI[gunTuru(m, harita)]}`}>
              <div>{KISA[d.getDay()]}</div>
              <div className="font-bold text-sm">{d.getDate()}</div>
              <div>{AYLAR[d.getMonth()]}</div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-slate-600">Sarı: cumartesi · Turuncu: pazar · Kırmızı: resmi tatil · Pembe: yarım gün. Tatiller Ayarlar &gt; Resmi Tatiller&apos;den gelir.</p>
    </div>
  );
}
