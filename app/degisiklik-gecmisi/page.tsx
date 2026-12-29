"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import YardimBaglantisi from "@/components/YardimBaglantisi";
import { supabase } from "@/lib/supabase";

type Kayit = {
  id: number;
  zaman: string;
  tablo: string;
  kayit_id: string | null;
  islem: string;
  kullanici: string | null;
  ozet: string | null;
  degisenler: Record<string, any> | null;
  eski: Record<string, any> | null;
};

const TABLO_AD: Record<string, string> = {
  customer_orders: "Sipariş",
  production_tracking: "Üretim kaydı",
};

function goster(v: unknown) {
  if (v === null || v === undefined || v === "") return "boş";
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function ozetMetin(k: Kayit) {
  if (k.islem === "güncelleme" && k.degisenler) {
    return Object.entries(k.degisenler)
      .map(([alan, d]: [string, any]) => `${alan}: ${goster(d?.eski)} → ${goster(d?.yeni)}`)
      .join("; ");
  }
  if (k.islem === "ekleme") return "Yeni kayıt eklendi";
  if (k.islem === "silme") return "Kayıt silindi";
  return "";
}

export default function DegisiklikGecmisiPage() {
  const [kayitlar, setKayitlar] = useState<Kayit[]>([]);
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [tablo, setTablo] = useState("");
  const [islem, setIslem] = useState("");
  const [ara, setAra] = useState("");
  const [limit, setLimit] = useState(500);

  async function yukle() {
    setYukleniyor(true);
    setHata("");
    const { data, error } = await supabase
      .from("degisiklik_gecmisi")
      .select("*")
      .order("zaman", { ascending: false })
      .limit(limit);
    if (error) setHata(error.message);
    else setKayitlar((data || []) as Kayit[]);
    setYukleniyor(false);
  }

  useEffect(() => {
    yukle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [limit]);

  const liste = useMemo(() => {
    const q = ara.trim().toLocaleLowerCase("tr");
    return kayitlar.filter((k) => {
      if (tablo && k.tablo !== tablo) return false;
      if (islem && k.islem !== islem) return false;
      if (!q) return true;
      return `${k.ozet || ""} ${k.kullanici || ""} ${ozetMetin(k)}`.toLocaleLowerCase("tr").includes(q);
    });
  }, [kayitlar, tablo, islem, ara]);

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 p-6 overflow-x-hidden">
        <div className="max-w-7xl mx-auto space-y-5">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Değişiklik Geçmişi</h1>
            <YardimBaglantisi id="sistem--degisiklik-gecmisi" />
            <p className="text-slate-600">
              Siparişlerde ve üretim kayıtlarında yapılan her ekleme, güncelleme ve silme: ne zaman, kim, eski ve yeni değer. Yalnızca yönetici görür, kayıtlar silinemez ve değiştirilemez.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 items-end">
            <label className="text-sm">
              <span className="block font-semibold mb-1">Tablo</span>
              <select value={tablo} onChange={(e) => setTablo(e.target.value)} className="bg-white border border-slate-300 rounded-xl px-3 py-2">
                <option value="">Tümü</option>
                <option value="customer_orders">Sipariş</option>
                <option value="production_tracking">Üretim kaydı</option>
              </select>
            </label>
            <label className="text-sm">
              <span className="block font-semibold mb-1">İşlem</span>
              <select value={islem} onChange={(e) => setIslem(e.target.value)} className="bg-white border border-slate-300 rounded-xl px-3 py-2">
                <option value="">Tümü</option>
                <option value="ekleme">Ekleme</option>
                <option value="güncelleme">Güncelleme</option>
                <option value="silme">Silme</option>
              </select>
            </label>
            <label className="text-sm flex-1 min-w-[14rem]">
              <span className="block font-semibold mb-1">Ara (sipariş no, üretim no, kullanıcı, alan)</span>
              <input value={ara} onChange={(e) => setAra(e.target.value)} className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2" />
            </label>
            <label className="text-sm">
              <span className="block font-semibold mb-1">Son kaç kayıt</span>
              <select value={limit} onChange={(e) => setLimit(Number(e.target.value))} className="bg-white border border-slate-300 rounded-xl px-3 py-2">
                {[200, 500, 1000, 5000].map((n) => (
                  <option key={n} value={n}>{n}</option>
                ))}
              </select>
            </label>
            <button onClick={yukle} className="bg-slate-800 hover:bg-slate-900 text-white rounded-xl px-4 py-2 text-sm font-semibold">Yenile</button>
          </div>

          {hata && <div className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-4 text-sm">Geçmiş okunamadı: {hata}</div>}

          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  {["Zaman", "Tablo", "Kayıt", "İşlem", "Kullanıcı", "Değişiklik"].map((h) => (
                    <th key={h} className="px-3 py-2 text-left whitespace-nowrap">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {yukleniyor ? (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">Yükleniyor…</td></tr>
                ) : liste.length === 0 ? (
                  <tr><td colSpan={6} className="px-3 py-8 text-center text-slate-500">Kayıt yok. Geçmiş, bu özellik açıldıktan sonraki değişikliklerden itibaren tutulur.</td></tr>
                ) : (
                  liste.map((k) => (
                    <tr key={k.id} className="border-t border-slate-100 align-top hover:bg-slate-50">
                      <td className="px-3 py-2 whitespace-nowrap">{new Date(k.zaman).toLocaleString("tr-TR")}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{TABLO_AD[k.tablo] || k.tablo}</td>
                      <td className="px-3 py-2 whitespace-nowrap font-semibold">{k.ozet || k.kayit_id}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{k.islem}</td>
                      <td className="px-3 py-2 whitespace-nowrap">{k.kullanici || "-"}</td>
                      <td className="px-3 py-2 min-w-[22rem] text-slate-700 break-words">{ozetMetin(k)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="text-xs text-slate-500">{liste.length} kayıt gösteriliyor.</p>
        </div>
      </section>
    </main>
  );
}
