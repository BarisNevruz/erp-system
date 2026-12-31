"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { exportXlsx } from "@/lib/export";
import { hepsiniGetir } from "@/lib/calisma";
import { useTatiller } from "@/components/TakvimSeridi";
import { GUN_ADI, gunAciklamasi, gunTuru, type GunTuru } from "@/lib/takvim";

type Is = { tarih: string; kisi: string; saat: number; mesai: number; tur: GunTuru };
const TURLER = ["cumartesi", "pazar", "arife", "resmi"] as const;
const AYLAR = ["Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran", "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık"];
const f = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 1 });

/**
 * Hafta sonu ve resmi tatilde yapılan çalışmalar: ay ve yıl bazında adam-saat.
 * Saat kaynağı production_assignments. Saati yazılmamış kroki girişleri yalnız kişi-gün sayılır.
 */
export default function TatilCalismalari({ yenile = 0 }: { yenile?: number }) {
  const { harita } = useTatiller();
  const [ham, setHam] = useState<{ tarih: string; kisi: string; saat: number; mesai: number }[]>([]);
  const [hata, setHata] = useState("");
  const [yil, setYil] = useState(new Date().getFullYear());
  const [acik, setAcik] = useState(false);

  useEffect(() => {
    let iptal = false;
    (async () => {
      const [a, g] = await Promise.all([
        hepsiniGetir((x, y) => supabase.from("production_assignments").select("id, work_date, actual_hours, fazla_mesai, kisi_sayisi, production_workers(full_name, name)").order("id", { ascending: true }).range(x, y)),
        hepsiniGetir((x, y) => supabase.from("production_area_entries").select("id, entry_date, worker_names").order("id", { ascending: true }).range(x, y)),
      ]);
      if (iptal) return;
      setHata([a.error?.message, g.error?.message].filter(Boolean).join(" | "));
      const l: { tarih: string; kisi: string; saat: number; mesai: number }[] = [];
      const var_ = new Set<string>();
      (a.data || []).forEach((x: any) => {
        const saat = Number(x.actual_hours || 0);
        const kisi = x.production_workers?.full_name || x.production_workers?.name || (x.kisi_sayisi ? `Adı yazılmamış (${x.kisi_sayisi} kişi)` : "") || "Silinmiş personel";
        if (!x.work_date || saat <= 0) return; // yalnız gerçekleşen çalışma
        l.push({ tarih: x.work_date, kisi, saat, mesai: Number(x.fazla_mesai || 0) });
        var_.add(x.work_date + "|" + kisi);
      });
      (g.data || []).forEach((x: any) =>
        (x.worker_names || []).forEach((kisi: string) => {
          const k = x.entry_date + "|" + kisi;
          if (!x.entry_date || var_.has(k)) return;
          var_.add(k);
          l.push({ tarih: x.entry_date, kisi, saat: 0, mesai: 0 });
        })
      );
      setHam(l);
    })();
    return () => {
      iptal = true;
    };
  }, [yenile]);

  const isler: Is[] = useMemo(() => ham.map((x) => ({ ...x, tur: gunTuru(x.tarih, harita) })).filter((x) => x.tur !== "is"), [ham, harita]);
  const yillar = [...new Set([new Date().getFullYear(), ...isler.map((x) => Number(x.tarih.slice(0, 4)))])].sort((a, b) => b - a);
  const yilin = isler.filter((x) => x.tarih.startsWith(String(yil)));
  const ozet = (l: Is[]) => ({
    saat: Object.fromEntries(TURLER.map((t) => [t, l.filter((x) => x.tur === t).reduce((s, x) => s + x.saat, 0)])) as Record<(typeof TURLER)[number], number>,
    toplam: l.reduce((s, x) => s + x.saat, 0),
    mesai: l.reduce((s, x) => s + x.mesai, 0),
    kisiGun: new Set(l.map((x) => x.tarih + "|" + x.kisi)).size,
    kisi: new Set(l.map((x) => x.kisi)).size,
    gun: new Set(l.map((x) => x.tarih)).size,
  });
  const aylik = AYLAR.map((ad, i) => ({ ad, ...ozet(yilin.filter((x) => Number(x.tarih.slice(5, 7)) === i + 1)) }));
  const top = ozet(yilin);
  const kisiler = [...new Set(yilin.map((x) => x.kisi))].map((k) => ({ ad: k, ...ozet(yilin.filter((x) => x.kisi === k)) })).sort((a, b) => b.toplam - a.toplam);

  function excel() {
    const sat = (r: { ad: string } & ReturnType<typeof ozet>, ilk: string) => ({
      [ilk]: r.ad,
      ...Object.fromEntries(TURLER.map((t) => [GUN_ADI[t] + " (saat)", r.saat[t]])),
      "Toplam saat": r.toplam,
      "Bunun fazla mesaisi": r.mesai,
      "Kişi-gün": r.kisiGun,
      "Çalışılan tatil günü": r.gun,
    });
    void exportXlsx(
      [
        { name: "Aylık", rows: [...aylik.map((r) => sat(r, "Ay")), sat({ ad: `${yil} toplamı`, ...top }, "Ay")] },
        { name: "Kişi bazında", rows: kisiler.map((r) => sat(r, "Personel")) },
        { name: "Gün gün", rows: [...yilin].sort((a, b) => b.tarih.localeCompare(a.tarih)).map((x) => ({ Tarih: x.tarih, Gün: gunAciklamasi(x.tarih, harita), Personel: x.kisi, "Gerçekleşen saat": x.saat, "Fazla mesai": x.mesai })) },
      ],
      `tatil-calismalari-${yil}`
    );
  }

  const Satir = ({ r, kalin }: { r: { ad: string } & ReturnType<typeof ozet>; kalin?: boolean }) => (
    <tr className={`border-t border-slate-100 ${kalin ? "font-bold bg-slate-50" : ""}`}>
      <td className="px-2 py-1">{r.ad}</td>
      {TURLER.map((t) => (
        <td key={t} className="px-2 py-1 text-right">{r.saat[t] ? f(r.saat[t]) : "-"}</td>
      ))}
      <td className="px-2 py-1 text-right font-semibold">{r.toplam ? f(r.toplam) : "-"}</td>
      <td className="px-2 py-1 text-right font-semibold text-orange-800">{r.mesai ? f(r.mesai) : "-"}</td>
      <td className="px-2 py-1 text-right">{r.kisiGun || "-"}</td>
      <td className="px-2 py-1 text-right">{r.gun || "-"}</td>
    </tr>
  );
  const Baslik = ({ ilk }: { ilk: string }) => (
    <thead className="bg-slate-50 text-slate-700">
      <tr>
        {[ilk, ...TURLER.map((t) => GUN_ADI[t]), "Toplam saat", "Fazla mesai", "Kişi-gün", "Gün"].map((h, i) => (
          <th key={h} className={`px-2 py-1 ${i ? "text-right" : "text-left"}`}>{h}</th>
        ))}
      </tr>
    </thead>
  );

  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-3 shadow-sm text-slate-900">
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <b>Tatil ve hafta sonu çalışmaları</b>
        <select value={yil} onChange={(e) => setYil(Number(e.target.value))} className="border border-slate-300 rounded-md px-2 py-1" aria-label="Yıl">
          {yillar.map((y) => <option key={y}>{y}</option>)}
        </select>
        <span>
          {f(top.toplam)} adam-saat, {f(top.mesai)} saati fazla mesai · resmi tatilde {f(top.saat.resmi + top.saat.arife)} saat · {top.kisi} kişi · {top.gun} gün
        </span>
        <span className="ml-auto flex gap-1">
          <button type="button" onClick={() => setAcik(!acik)} className="border border-slate-300 rounded-md px-2 py-1 font-semibold">
            {acik ? "Gizle" : "Ay ve kişi dökümünü aç"}
          </button>
          <button type="button" data-yaz="disa_aktar" onClick={excel} className="bg-emerald-600 text-white rounded-md px-2 py-1 font-semibold">
            Excel indir
          </button>
        </span>
      </div>
      {hata && <p className="text-sm text-red-700 mt-2">Çalışma kayıtları okunamadı: {hata}</p>}
      {acik && (
        <div className="grid xl:grid-cols-2 gap-4 mt-3 overflow-x-auto">
          <table data-tf-skip="1" className="w-full text-sm">
            <Baslik ilk="Ay" />
            <tbody>
              {aylik.map((r) => <Satir key={r.ad} r={r} />)}
              <Satir r={{ ad: `${yil} toplamı`, ...top }} kalin />
            </tbody>
          </table>
          <table data-tf-skip="1" className="w-full text-sm self-start">
            <Baslik ilk="Personel" />
            <tbody>
              {kisiler.map((r) => <Satir key={r.ad} r={r} />)}
              {!kisiler.length && (
                <tr><td colSpan={9} className="px-2 py-4 text-slate-600">Bu yıl tatil günlerine girilmiş gerçekleşen çalışma yok.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      )}
      <p className="mt-2 text-xs text-slate-600">Saatler Günlük Faaliyet, Üretim İlerlemesi, Üretim Planlama ve Kapasite Planlama&apos;ya girilen gerçekleşen saatlerden gelir. Saati yazılmamış girişler yalnız kişi-gün sayılır.</p>
    </div>
  );
}
