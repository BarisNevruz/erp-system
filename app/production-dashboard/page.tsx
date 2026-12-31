"use client";

import { isProductionDone, isProductionLate } from "@/lib/production-status";
import Sidebar from "@/components/Sidebar";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { uretimYeniUstte, yeniUstte } from "@/lib/siralama";

type CustomerOrder = {
  id: string;
  siparis_no?: string;
  musteri?: string;
  ulke?: string | null;
  proje_adi?: string;
  urun_tipi?: string;
  termin_tarihi?: string;
};

type Production = {
  id: string;
  project_id?: string;
  customer_order_id?: string;
  uretim_no?: string;
  uretim_durumu?: string;
  uretim_yuzdesi?: number;
  son_asama?: string;
  sorumlu?: string;
  notlar?: string;
  bitis_tarihi?: string;
};

type Entry = {
  id: string;
  production_id: string;
  uretim_no?: string;
  area_name?: string;
  stage_name?: string;
  quantity?: number;
  progress_percent?: number;
  worker_names?: string[];
  entry_date?: string;
  notes?: string;
  created_at?: string;
};

type Row = Production & {
  order?: CustomerOrder;
};

export default function ProductionDashboardPage() {
  const [workers, setWorkers] = useState<any[]>([]);
  const [productions, setProductions] = useState<Row[]>([]);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    // Sorgular birbirini beklemeden aynı anda gider.
    const istek1 = Promise.resolve(supabase
      .from("production_workers")
      .select("*"));
    const istek2 = Promise.resolve(supabase
      .from("customer_orders")
      .select("*"));
    const istek3 = Promise.resolve(supabase
      .from("production_tracking")
      .select("*")
      .order("uretim_no", { ascending: true }));
    const istek4 = Promise.resolve(supabase
      .from("production_area_entries")
      .select("*")
      .order("entry_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20));
    setLoading(true);

    const { data: workerData } = await istek1;

    const { data: orders } = await istek2;

    const { data: productionData, error: productionError } = await istek3;

    if (productionError) {
      alert("Üretim takip verileri alınamadı: " + productionError.message);
      setLoading(false);
      return;
    }

    const { data: entryData } = await istek4;

    const combined =
      (productionData || []).map((p: Production) => {
        const orderId = p.customer_order_id || p.project_id;
        const order = (orders || []).find(
          (o: CustomerOrder) => String(o.id) === String(orderId)
        );

        return { ...p, order };
      }) || [];

    setWorkers(workerData || []);
    setProductions(uretimYeniUstte(combined));
    setEntries(entryData || []);
    setLoading(false);
  }

  function kalanGun(tarih?: string) {
    if (!tarih) return 0;

    const bugun = new Date();
    const hedef = new Date(tarih);

    bugun.setHours(0, 0, 0, 0);
    hedef.setHours(0, 0, 0, 0);

    return Math.ceil((hedef.getTime() - bugun.getTime()) / 86400000);
  }

  function getStatus(p: Row) {
    // Gecikme tanımı tüm sayfalarda ortaktır (lib/production-status)
    if (isProductionLate(p.order?.termin_tarihi, p.uretim_durumu, p.uretim_yuzdesi)) {
      return "Geciken";
    }

    return p.uretim_durumu === "Planlandı" || !p.uretim_durumu ? "Beklemede" : p.uretim_durumu;
  }

  const toplam = productions.length;

  const aktif = productions.filter((p) => {
    const s = getStatus(p);
    return s === "Devam Ediyor" || s === "Üretime Başlandı" || s === "Üretime Alındı";
  }).length;

  const tamamlanan = productions.filter((p) =>
    isProductionDone(p.uretim_durumu, p.uretim_yuzdesi)
  ).length;

  const geciken = productions.filter((p) => getStatus(p) === "Geciken").length;

  const aktifPersonel = workers.filter((w) => w.active !== false).length;

  const terminYaklasan = productions.filter((p) => {
    const gun = kalanGun(p.order?.termin_tarihi);
    return p.order?.termin_tarihi && gun <= 7 && Number(p.uretim_yuzdesi || 0) < 100;
  });

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-6 overflow-x-hidden">
        <div className="w-full space-y-6">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">
              Üretim Dashboard
            </h1>
            <p className="text-slate-600 mt-2">
              Üretim takip, müşteri siparişleri ve krokili üretim giriş merkezi
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Kpi title="Toplam Üretim" value={toplam} />
            <Kpi title="Aktif Üretim" value={aktif} />
            <Kpi title="Tamamlanan" value={tamamlanan} />
            <Kpi title="Geciken" value={geciken} danger />
            <Kpi title="Aktif Personel" value={aktifPersonel} />
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-xl font-bold mb-4 text-slate-900">
              Üretim Kayıtları
            </h2>

            <div className="overflow-x-auto">
              <table data-tf-page="15" className="w-full border border-slate-200 text-sm text-slate-900">
                <thead className="bg-slate-800 text-white">
                  <tr>
                    <th className="px-3 py-2 text-left">Üretim No</th>
                    <th className="px-3 py-2 text-left">Müşteri</th>
                    <th className="px-3 py-2 text-left">Ülke</th>
                    <th className="px-3 py-2 text-left">Proje</th>
                    <th className="px-3 py-2 text-left">Ürün</th>
                    <th className="px-3 py-2 text-left">Termin</th>
                    <th className="px-3 py-2 text-left">Durum</th>
                    <th className="px-3 py-2 text-left">İlerleme</th>
                    <th className="px-3 py-2 text-left">Son Aşama</th>
                  </tr>
                </thead>
                <tbody>
                  {productions.map((p) => {
                    const status = getStatus(p);
                    const percent = Number(p.uretim_yuzdesi || 0);
                    const renk =
                      status === "Geciken" ? "bg-red-500" : percent >= 100 ? "bg-green-600" : "bg-blue-600";

                    return (
                      <tr key={p.id} className="border-t border-slate-100 hover:bg-slate-50">
                        <td className="px-3 py-1.5 font-bold whitespace-nowrap">{p.uretim_no || "-"}</td>
                        <td className="px-3 py-1.5">{p.order?.musteri || "-"}</td>
                        <td className="px-3 py-1.5">{p.order?.ulke || "-"}</td>
                        <td className="px-3 py-1.5">{p.order?.proje_adi || "-"}</td>
                        <td className="px-3 py-1.5">{p.order?.urun_tipi || "-"}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">{p.order?.termin_tarihi || "-"}</td>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          <span
                            className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                              status === "Geciken"
                                ? "bg-red-100 text-red-700"
                                : percent >= 100
                                ? "bg-green-100 text-green-700"
                                : "bg-blue-100 text-blue-700"
                            }`}
                          >
                            {status}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 whitespace-nowrap">
                          <div className="flex items-center gap-2 min-w-[120px]">
                            <div className="flex-1 bg-slate-200 h-2 rounded-full overflow-hidden">
                              <div className={`h-2 ${renk}`} style={{ width: `${Math.min(100, percent)}%` }} />
                            </div>
                            <span className="font-semibold w-10 text-right">%{percent}</span>
                          </div>
                        </td>
                        <td className="px-3 py-1.5">{p.son_asama || "-"}</td>
                      </tr>
                    );
                  })}

                  {productions.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-3 py-6 text-center text-slate-500">
                        Üretim kaydı bulunamadı.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-xl font-bold mb-4 text-slate-900">
                Termin Yaklaşan / Geciken
              </h2>

              <div className="overflow-x-auto">
                <table data-tf-page="15" className="w-full border border-slate-200 text-sm text-slate-900">
                  <thead className="bg-slate-800 text-white">
                    <tr>
                      <th className="px-3 py-2 text-left">Üretim No</th>
                      <th className="px-3 py-2 text-left">Müşteri</th>
                      <th className="px-3 py-2 text-left">Ülke</th>
                      <th className="px-3 py-2 text-left">Termin</th>
                      <th className="px-3 py-2 text-left">Kalan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {terminYaklasan.map((p) => {
                      const gun = kalanGun(p.order?.termin_tarihi);
                      return (
                        <tr key={p.id} className="border-t border-slate-100">
                          <td className="px-3 py-1.5 font-semibold whitespace-nowrap">{p.uretim_no || "-"}</td>
                          <td className="px-3 py-1.5">{p.order?.musteri || "-"}</td>
                          <td className="px-3 py-1.5">{p.order?.ulke || "-"}</td>
                          <td className="px-3 py-1.5 whitespace-nowrap">{p.order?.termin_tarihi || "-"}</td>
                          <td
                            className={`px-3 py-1.5 whitespace-nowrap ${
                              gun < 0 ? "text-red-600 font-bold" : gun <= 3 ? "text-yellow-600 font-bold" : "text-slate-600"
                            }`}
                          >
                            {gun < 0 ? `${Math.abs(gun)} gün gecikti` : `${gun} gün kaldı`}
                          </td>
                        </tr>
                      );
                    })}

                    {terminYaklasan.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          Yaklaşan veya geciken kayıt yok.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
              <h2 className="text-xl font-bold mb-4 text-slate-900">
                Son Üretim Girişleri
              </h2>

              <div className="space-y-3">
                {entries.map((e) => (
                  <div key={e.id} className="border-b border-slate-100 pb-3">
                    <p className="font-bold text-slate-900">
                      {e.uretim_no || "-"} / {e.stage_name || "-"}
                    </p>
                    <p className="text-sm text-slate-600">
                      {e.area_name || "-"} / İş-Parça: {e.quantity || 1}
                    </p>
                    <p className="text-sm text-blue-600 font-semibold">
                      Aşama ilerleme: %{e.progress_percent || 0}
                    </p>
                    <p className="text-xs text-slate-500">
                      Personel: {(e.worker_names || []).join(", ") || "-"} / Tarih:{" "}
                      {e.entry_date || "-"}
                    </p>
                  </div>
                ))}

                {entries.length === 0 && (
                  <p className="text-slate-500">Kayıt bulunamadı.</p>
                )}
              </div>
            </div>
          </div>

          {loading && (
            <p className="text-sm text-slate-500">Veriler yükleniyor...</p>
          )}
        </div>
      </section>
    </main>
  );
}

function Kpi({
  title,
  value,
  danger = false,
}: {
  title: string;
  value: number;
  danger?: boolean;
}) {
  return (
    <div
      className={`rounded-2xl p-5 border shadow-sm ${
        danger ? "bg-red-50 border-red-200" : "bg-white border-slate-200"
      }`}
    >
      <p
        className={
          danger
            ? "text-red-600 font-semibold"
            : "text-slate-600 font-semibold"
        }
      >
        {title}
      </p>

      <p
        className={`text-3xl font-bold mt-2 ${
          danger ? "text-red-700" : "text-slate-900"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

function Info({
  title,
  value,
  bold = false,
}: {
  title: string;
  value: string | number;
  bold?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-slate-500">{title}</p>
      <p className={bold ? "font-bold text-slate-900" : "text-slate-800"}>
        {value}
      </p>
    </div>
  );
}