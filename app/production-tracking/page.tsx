"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { uretimYeniUstte } from "@/lib/siralama";
import { uretimiTamamla } from "@/lib/asama";
import { useAracSaatleri } from "@/lib/mesai";
import { exportXlsx, fileStamp, printRowsPdf } from "@/lib/export";
import { isProductionDone, isProductionLate } from "@/lib/production-status";
import { uretimeAl, uretimeAlindiMi } from "@/lib/uretime-al";

type CustomerOrder = {
  id: string;
  siparis_no?: string;
  musteri?: string;
  ulke?: string | null;
  proje_adi?: string;
  urun_tipi?: string;
  adet?: number;
  termin_tarihi?: string;
};

type Production = {
  id: string;
  project_id: string;
  customer_order_id?: string;
  uretim_no?: string;
  uretim_durumu: string;
  uretim_yuzdesi: number;
  son_asama?: string;
  sorumlu?: string;
  notlar?: string;
  bitis_tarihi?: string;
};

type Row = Production & {
  order?: CustomerOrder;
};

export default function ProductionTrackingPage() {
  const araclar = useAracSaatleri(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tümü");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    // Sorgular birbirini beklemeden aynı anda gider.
    const istek1 = Promise.resolve(supabase
      .from("customer_orders")
      .select("*"));
    const istek2 = Promise.resolve(supabase
      .from("production_tracking")
      .select("*")
      .order("uretim_no", { ascending: true }));
    setLoading(true);

    const { data: orders, error: orderError } = await istek1;

    if (orderError) {
      alert("Müşteri siparişleri alınamadı: " + orderError.message);
      setLoading(false);
      return;
    }

    const { data: productions, error: productionError } = await istek2;

    if (productionError) {
      alert("Üretim kayıtları alınamadı: " + productionError.message);
      setLoading(false);
      return;
    }

    const combined =
      productions?.map((p: Production) => {
        const order = orders?.find(
          (o: CustomerOrder) =>
            o.id === p.customer_order_id || o.id === p.project_id
        );

        return { ...p, order };
      }) || [];

    setRows(uretimYeniUstte(combined));
    setLoading(false);
  }

  async function bekleyeniUretimeAl(row: Row) {
    const orderId = row.customer_order_id || row.project_id;
    if (!orderId) return alert("Bu kaydın siparişi bulunamadı.");
    const sonuc = await uretimeAl(orderId, [row.id]);
    alert(sonuc.mesaj);
    loadData();
  }

  async function markCompleted(row: Row) {
    if (!uretimeAlindiMi(row.uretim_durumu)) return alert("Önce kaydı 'Üretime Al' ile üretime alın.");
    const ok = confirm(
      `${row.uretim_no || "-"} üretim numarasını tamamlandı yapmak istiyor musunuz?`
    );

    if (!ok) return;

    // Durum, yüzde ve aşamalar birbirini tutsun: 13 aşama da kapatılır (Üretim İlerlemesi ile aynı kural).
    const hata = await uretimiTamamla(row.id, row.uretim_no || "");
    if (hata) return alert("Tamamlandı yapılamadı: " + hata);

    alert("Üretim tamamlandı olarak işaretlendi.");
    loadData();
  }

  function getStatus(row: Row) {
    // Gecikme tanımı tüm sayfalarda ortaktır (lib/production-status)
    if (
      isProductionLate(
        row.order?.termin_tarihi,
        row.uretim_durumu,
        row.uretim_yuzdesi
      )
    ) {
      return "Geciken";
    }

    // Üretime alınmamış kayıtlar (Beklemede / eski "Planlandı") tek durum olarak gösterilir
    if (!uretimeAlindiMi(row.uretim_durumu) && row.uretim_durumu !== "İptal") return "Beklemede";
    return row.uretim_durumu;
  }

  function statusClass(status: string) {
    if (status === "Tamamlandı" || status === "Sevk Edildi")
      return "bg-green-100 text-green-700";
    if (status === "Geciken") return "bg-red-100 text-red-700";
    if (status === "Devam Ediyor" || status === "Üretime Başlandı")
      return "bg-yellow-100 text-yellow-700";
    if (status === "Beklemede") return "bg-slate-100 text-slate-700";
    if (status === "Üretime Alındı") return "bg-indigo-100 text-indigo-700";
    return "bg-blue-100 text-blue-700";
  }

  function exportExcel() {
    const exportRows = filteredRows.map((r) => ({
      "Üretim No": r.uretim_no || "",
      Müşteri: r.order?.musteri || "",
      Ülke: r.order?.ulke || "",
      Proje: r.order?.proje_adi || "",
      Ürün: r.order?.urun_tipi || "",
      Termin: r.order?.termin_tarihi || "",
      "Üretim %": r.uretim_yuzdesi || 0,
      Durum: getStatus(r),
      "Son Aşama": r.son_asama || "",
      ...araclar.sutunlar(r.id),
      Sorumlu: r.sorumlu || "",
      "Bitiş Tarihi": r.bitis_tarihi || "",
      Not: r.notlar || "",
    }));

    void exportXlsx([{ name: "Üretim Takip", rows: exportRows }], "uretim-takip-" + fileStamp());
  }

  function exportPdf() {
    const exportRows = filteredRows.map((r) => ({
      "Üretim No": r.uretim_no || "",
      Müşteri: r.order?.musteri || "",
      Ülke: r.order?.ulke || "",
      Proje: r.order?.proje_adi || "",
      Ürün: r.order?.urun_tipi || "",
      Termin: r.order?.termin_tarihi || "",
      "Üretim %": r.uretim_yuzdesi || 0,
      "Son Aşama": r.son_asama || "",
      ...araclar.sutunlar(r.id),
      Sorumlu: r.sorumlu || "",
    }));
    printRowsPdf("Üretim Takip", exportRows);
  }

  const filteredRows = rows.filter((row) => {
    const status = getStatus(row);

    const text = `
      ${row.uretim_no || ""}
      ${row.order?.musteri || ""}
      ${row.order?.ulke || ""}
      ${row.order?.proje_adi || ""}
      ${row.order?.urun_tipi || ""}
      ${row.son_asama || ""}
      ${row.sorumlu || ""}
    `.toLowerCase();

    return (
      text.includes(search.toLowerCase()) &&
      (statusFilter === "Tümü" || status === statusFilter)
    );
  });

  const total = rows.length;
  const planned = rows.filter((r) => getStatus(r) === "Beklemede").length;
  const active = rows.filter(
    (r) =>
      getStatus(r) === "Üretime Alındı" ||
      getStatus(r) === "Üretime Başlandı" ||
      getStatus(r) === "Devam Ediyor"
  ).length;
  const delayed = rows.filter((r) => getStatus(r) === "Geciken").length;
  const completed = rows.filter((r) =>
    isProductionDone(r.uretim_durumu, r.uretim_yuzdesi)
  ).length;

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-6 overflow-x-hidden">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Üretim Takip</h1>
            <p className="text-slate-500">
              Proje siparişi girilince her ürün için kayıt otomatik oluşur ve 'Beklemede' görünür. 'Üretime Al' ile üretim girişleri açılır.
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Ara..."
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option>Tümü</option>
                <option>Beklemede</option>
                <option>Üretime Alındı</option>
                <option>Üretime Başlandı</option>
                <option>Devam Ediyor</option>
                <option>Tamamlandı</option>
                <option>Sevk Edildi</option>
                <option>Geciken</option>
              </select>

              <button
                onClick={loadData}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                Yenile
              </button>

              <button data-yaz="disa_aktar"
                onClick={exportExcel}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                Excel'e Aktar
              </button>
              <button data-yaz="disa_aktar"
                onClick={exportPdf}
                className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                PDF'e Aktar
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            <Kpi title="Toplam" value={total} />
            <Kpi title="Beklemede (üretime alınmadı)" value={planned} />
            <Kpi title="Devam Eden" value={active} />
            <Kpi title="Geciken" value={delayed} />
            <Kpi title="Tamamlanan" value={completed} />
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-auto max-h-[68vh]">
            <table data-tf-page="15" className="w-full text-sm">
              <thead className="bg-slate-100 text-slate-700 sticky top-0 z-10">
                <tr>
                  <th className="px-2 py-1.5 text-left">Üretim No</th>
                  <th className="px-2 py-1.5 text-left">Müşteri</th>
                  <th className="px-2 py-1.5 text-left">Ülke</th>
                  <th className="px-2 py-1.5 text-left">Proje</th>
                  <th className="px-2 py-1.5 text-left">Ürün</th>
                  <th className="px-2 py-1.5 text-left">Termin</th>
                  <th className="px-2 py-1.5 text-left">Durum</th>
                  <th className="px-2 py-1.5 text-left">Üretim %</th>
                  <th className="px-2 py-1.5 text-left">Son Aşama</th>
                  <th className="px-2 py-1.5 text-left">Sorumlu</th>
                  <th className="px-2 py-1.5 text-left">Bitiş</th>
                  <th className="px-2 py-1.5 text-left">Not</th>
                  <th className="px-2 py-1.5 text-left">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((row) => {
                  const status = getStatus(row);
                  const isCompleted =
                    status === "Tamamlandı" || status === "Sevk Edildi";

                  return (
                    <tr key={row.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-2 py-1 font-bold text-slate-900 whitespace-nowrap">{row.uretim_no || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{row.order?.musteri || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{row.order?.ulke || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{row.order?.proje_adi || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{row.order?.urun_tipi || "-"}</td>
                      <td className="px-2 py-1 text-slate-800 whitespace-nowrap">{row.order?.termin_tarihi || "-"}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        <span
                          className={`px-2 py-0.5 rounded-full text-xs font-semibold ${statusClass(
                            status
                          )}`}
                        >
                          {status}
                        </span>
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        <div className="flex items-center gap-2 min-w-[110px]">
                          <div className="flex-1 bg-slate-200 rounded-full h-1.5">
                            <div
                              className={`h-1.5 rounded-full ${
                                status === "Geciken"
                                  ? "bg-red-500"
                                  : status === "Beklemede"
                                  ? "bg-slate-400"
                                  : "bg-green-500"
                              }`}
                              style={{
                                width: `${Math.min(Number(row.uretim_yuzdesi) || 0, 100)}%`,
                              }}
                            />
                          </div>
                          <span className="font-semibold text-slate-900 w-9 text-right">
                            {row.uretim_yuzdesi || 0}%
                          </span>
                        </div>
                      </td>
                      <td className="px-2 py-1 text-slate-800">{row.son_asama || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{row.sorumlu || "-"}</td>
                      <td className="px-2 py-1 text-slate-800 whitespace-nowrap">{row.bitis_tarihi || "-"}</td>
                      <td className="px-2 py-1 text-slate-700 max-w-[220px] truncate" title={row.notlar || ""}>{row.notlar || "-"}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        {!uretimeAlindiMi(row.uretim_durumu) && row.uretim_durumu !== "İptal" && (
                          <button data-yaz="uretim_yaz"
                            onClick={() => bekleyeniUretimeAl(row)}
                            className="mr-1 bg-indigo-600 hover:bg-indigo-700 text-white rounded-md px-2 py-0.5 text-xs font-semibold"
                          >
                            Üretime Al
                          </button>
                        )}
                        <button data-yaz="uretim_yaz"
                          onClick={() => markCompleted(row)}
                          disabled={isCompleted}
                          className={
                            isCompleted
                              ? "bg-slate-200 text-slate-500 rounded-md px-2 py-0.5 text-xs font-semibold cursor-not-allowed"
                              : "bg-green-100 hover:bg-green-200 text-green-800 rounded-md px-2 py-0.5 text-xs font-semibold"
                          }
                        >
                          {isCompleted ? "Tamamlandı" : "Tamamlandı Yap"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={13} className="px-3 py-6 text-center text-slate-600">
                      Kayıt bulunamadı.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {loading && (
            <p className="text-slate-500 text-sm">Veriler yükleniyor...</p>
          )}
        </div>
      </section>
    </main>
  );
}

function Kpi({ title, value }: { title: string; value: number }) {
  return (
    <div className="bg-white rounded-lg border border-slate-200 px-3 py-1.5 flex items-center justify-between gap-2">
      <p className="text-slate-600 text-sm">{title}</p>
      <p className="text-xl font-bold text-slate-900">{value}</p>
    </div>
  );
}
