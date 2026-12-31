"use client";

import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { uretimYeniUstte } from "@/lib/siralama";
import { uretimeAlindiMi } from "@/lib/uretime-al";
import { useAracSaatleri } from "@/lib/mesai";
import { exportXlsx, fileStamp, printRowsPdf } from "@/lib/export";
import { isProductionLate } from "@/lib/production-status";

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

type Worker = {
  id: string;
  full_name: string;
  department?: string;
  active?: boolean;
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
  baslama_tarihi?: string;
  bitis_tarihi?: string;
};

type Row = Production & {
  order?: CustomerOrder;
};

const STAGES = [
  "Planlama",
  "Şase Kanat Montajı",
  "Şase Kanat Kaynağı",
  "Genel Montaj",
  "Genel Kaynak",
  "Aksesuar Montajı",
  "Aksesuar Kaynağı",
  "Taşlama Temizlik",
  "Kumlama",
  "Metalizasyon",
  "Astarlama",
  "Boyama",
  "Konfor Montajı",
  "Sevk",
];

// Bu sayfalarda yalnızca üretime alınmış kayıtlar işlenir; "Beklemede" ve "Planlandı" bu yüzden listede yok.
const DURUMLAR = [
  "Üretime Alındı",
  "Üretime Başlandı",
  "Devam Ediyor",
  "Tamamlandı",
  "Sevk Edildi",
];

export default function ProductionProjectsPage() {
  const araclar = useAracSaatleri(0);
  const [rows, setRows] = useState<Row[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const [selectedProductionId, setSelectedProductionId] = useState("");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const [uretimDurumu, setUretimDurumu] = useState("Üretime Alındı");
  const [sonAsama, setSonAsama] = useState("Planlama");
  const [sorumlu, setSorumlu] = useState("");
  const [notlar, setNotlar] = useState("");
  const [baslamaTarihi, setBaslamaTarihi] = useState("");
  const [bitisTarihi, setBitisTarihi] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    // Sorgular birbirini beklemeden aynı anda gider.
    const istek1 = Promise.resolve(supabase
      .from("production_tracking")
      .select("*")
      .order("uretim_no", { ascending: true }));
    const istek2 = Promise.resolve(supabase
      .from("customer_orders")
      .select("*"));
    const istek3 = Promise.resolve(supabase
      .from("production_workers")
      .select("*")
      .eq("active", true)
      .order("full_name", { ascending: true }));
    setLoading(true);

    const { data: productions, error: productionError } = await istek1;

    if (productionError) {
      alert("Üretim kayıtları alınamadı: " + productionError.message);
      setLoading(false);
      return;
    }

    const { data: orders } = await istek2;

    const { data: workerData } = await istek3;

    const combined =
      (productions || []).filter((p: Production) => uretimeAlindiMi(p.uretim_durumu)).map((p: Production) => {
        const linkedOrderId = p.customer_order_id || p.project_id;

        const order = (orders || []).find(
          (o: CustomerOrder) => String(o.id) === String(linkedOrderId)
        );

        return {
          ...p,
          order,
        };
      }) || [];

    setRows(uretimYeniUstte(combined));
    setWorkers(workerData || []);
    setLoading(false);
  }

  function selectProduction(id: string) {
    const selected = rows.find((r) => r.id === id);
    if (!selected) return;

    setSelectedProductionId(id);
    setUretimDurumu(selected.uretim_durumu || "Üretime Alındı");
    setSonAsama(selected.son_asama || "Planlama");
    setSorumlu(selected.sorumlu || "");
    setNotlar(selected.notlar || "");
    setBaslamaTarihi(selected.baslama_tarihi || "");
    setBitisTarihi(selected.bitis_tarihi || "");

    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveProgress() {
    if (!selectedProductionId) {
      alert("Lütfen üretim numarası seçiniz.");
      return;
    }

    // Yüzde elle girilmez: aşama diyagramından hesaplanır, burada değiştirilmez.
    const finalStatus = uretimDurumu;

    const { error } = await supabase
      .from("production_tracking")
      .update({
        uretim_durumu: finalStatus,
        son_asama: sonAsama,
        sorumlu,
        notlar,
        baslama_tarihi: baslamaTarihi || null,
        bitis_tarihi: bitisTarihi || null,
      })
      .eq("id", selectedProductionId);

    if (error) {
      alert("Üretim güncelleme hatası: " + error.message);
      return;
    }

    alert("Üretim ilerlemesi güncellendi.");
    loadData();
  }

  async function deleteProduction(id: string) {
    if (!confirm("Bu üretim kaydını silmek istiyor musunuz?")) return;

    const { error } = await supabase
      .from("production_tracking")
      .delete()
      .eq("id", id);

    if (error) {
      alert("Silme hatası: " + error.message);
      return;
    }

    alert("Üretim kaydı silindi.");
    loadData();
  }

  function exportExcel() {
    const exportRows = filteredRows.map((r) => ({
      "Üretim No": r.uretim_no || "",
      Müşteri: r.order?.musteri || "",
      Ülke: r.order?.ulke || "",
      Proje: r.order?.proje_adi || "",
      Ürün: r.order?.urun_tipi || "",
      Termin: r.order?.termin_tarihi || "",
      Durum: r.uretim_durumu || "",
      "Üretim %": r.uretim_yuzdesi || 0,
      "Son Aşama": r.son_asama || "",
      ...araclar.sutunlar(r.id),
      Sorumlu: r.sorumlu || "",
      Not: r.notlar || "",
    }));

    if (exportRows.length === 0) {
      alert("Excel'e aktarılacak kayıt yok.");
      return;
    }

    void exportXlsx([{ name: "Üretim Projeleri", rows: exportRows }], "uretim-projeleri-" + fileStamp());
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
    printRowsPdf("Üretim Projeleri", exportRows);
  }

  const filteredRows = rows.filter((r) => {
    const text = `
      ${r.uretim_no || ""}
      ${r.order?.musteri || ""}
      ${r.order?.ulke || ""}
      ${r.order?.proje_adi || ""}
      ${r.order?.urun_tipi || ""}
      ${r.uretim_durumu || ""}
      ${r.son_asama || ""}
      ${r.sorumlu || ""}
      ${r.notlar || ""}
    `.toLowerCase();

    return text.includes(search.toLowerCase());
  });

  const selectedRow = rows.find((r) => r.id === selectedProductionId);

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-6 overflow-x-hidden">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">
              Üretim Projeleri
            </h1>
            <p className="text-slate-500">
              Üretim takipteki kayıtların ilerleme bilgilerini buradan girin.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi title="Toplam Üretim" value={rows.length} />
            <Kpi
              title="Planlanan"
              value={rows.filter((r) => (r.uretim_durumu || "") === "Üretime Alındı").length}
            />
            <Kpi
              title="Devam Eden"
              value={
                rows.filter(
                  (r) =>
                    r.uretim_durumu === "Devam Ediyor" ||
                    r.uretim_durumu === "Üretime Başlandı"
                ).length
              }
            />
            <Kpi
              title="Tamamlanan"
              value={
                rows.filter(
                  (r) =>
                    r.uretim_durumu === "Tamamlandı" ||
                    r.uretim_durumu === "Sevk Edildi"
                ).length
              }
            />
          </div>

          <div data-yaz="veri_yaz" className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900 mb-4">
              Üretim İlerlemesi Gir
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <select
                value={selectedProductionId}
                onChange={(e) => selectProduction(e.target.value)}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option value="">Üretim no seçiniz</option>
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.uretim_no || "No Yok"} - {r.order?.musteri || "Müşteri Yok"} -{" "}
                    {r.order?.proje_adi || "Proje Yok"}
                  </option>
                ))}
              </select>

              <select
                value={uretimDurumu}
                onChange={(e) => setUretimDurumu(e.target.value)}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                {DURUMLAR.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>

              <select
                value={sonAsama}
                onChange={(e) => setSonAsama(e.target.value)}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                {STAGES.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>


              <select
                value={sorumlu}
                onChange={(e) => setSorumlu(e.target.value)}
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              >
                <option value="">Sorumlu seçiniz</option>
                {workers.map((w) => (
                  <option key={w.id} value={w.full_name}>
                    {w.full_name}
                    {w.department ? ` - ${w.department}` : ""}
                  </option>
                ))}
              </select>

              <label className="text-sm font-semibold text-slate-700">
                Üretim başlangıcı
              <input
                type="date"
                value={baslamaTarihi}
                onChange={(e) => setBaslamaTarihi(e.target.value)}
                className="block w-full border border-slate-300 rounded-xl px-4 py-2 text-slate-900"
              />
              </label>

              <label className="text-sm font-semibold text-slate-700">
                Üretim bitişi
              <input
                type="date"
                value={bitisTarihi}
                onChange={(e) => setBitisTarihi(e.target.value)}
                className="block w-full border border-slate-300 rounded-xl px-4 py-2 text-slate-900"
              />
              </label>

              <button data-yaz="veri_yaz"
                onClick={saveProgress}
                className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                İlerlemeyi Kaydet
              </button>

              <textarea
                value={notlar}
                onChange={(e) => setNotlar(e.target.value)}
                placeholder="Üretim notu"
                rows={2}
                className="md:col-span-4 border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />
            </div>

            {selectedRow && (
              <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
                Seçilen üretim: <b>{selectedRow.uretim_no || "-"}</b> /{" "}
                {selectedRow.order?.musteri || "-"} /{" "}
                {selectedRow.order?.proje_adi || "-"} /{" "}
                {selectedRow.order?.urun_tipi || "-"}
              </div>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Üretim no, müşteri, proje, aşama ara..."
                className="border border-slate-300 rounded-xl px-4 py-3 text-slate-900"
              />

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

          <div className="bg-white rounded-xl border border-slate-200 overflow-auto max-h-[68vh]">
            <table className="w-full text-sm">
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
                  <th className="px-2 py-1.5 text-left">Not</th>
                  <th className="px-2 py-1.5 text-left">İşlem</th>
                </tr>
              </thead>
              <tbody>
                {filteredRows.map((r) => {
                  const gec = isProductionLate(
                    r.order?.termin_tarihi,
                    r.uretim_durumu,
                    r.uretim_yuzdesi
                  );
                  return (
                    <tr key={r.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-2 py-1 font-bold text-slate-900 whitespace-nowrap">{r.uretim_no || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{r.order?.musteri || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{r.order?.ulke || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{r.order?.proje_adi || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{r.order?.urun_tipi || "-"}</td>
                      <td className="px-2 py-1 text-slate-800 whitespace-nowrap">{r.order?.termin_tarihi || "-"}</td>
                      <td className="px-2 py-1 whitespace-nowrap text-slate-800">
                        {r.uretim_durumu || "Üretime Alındı"}
                        {gec && (
                          <span className="ml-1 rounded bg-red-100 text-red-700 px-1.5 py-0.5 text-xs font-semibold">
                            Geciken
                          </span>
                        )}
                      </td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        <div className="flex items-center gap-2 min-w-[110px]">
                          <div className="flex-1 bg-slate-200 rounded-full h-1.5">
                            <div
                              className="bg-green-500 h-1.5 rounded-full"
                              style={{ width: `${Math.min(Number(r.uretim_yuzdesi || 0), 100)}%` }}
                            />
                          </div>
                          <span className="font-semibold text-slate-900 w-9 text-right">{r.uretim_yuzdesi || 0}%</span>
                        </div>
                      </td>
                      <td className="px-2 py-1 text-slate-800">{r.son_asama || "-"}</td>
                      <td className="px-2 py-1 text-slate-800">{r.sorumlu || "-"}</td>
                      <td className="px-2 py-1 text-slate-700 max-w-[220px] truncate" title={r.notlar || ""}>{r.notlar || "-"}</td>
                      <td className="px-2 py-1 whitespace-nowrap">
                        <button data-yaz="veri_yaz"
                          onClick={() => selectProduction(r.id)}
                          className="bg-indigo-100 hover:bg-indigo-200 text-indigo-900 rounded-md px-2 py-0.5 text-xs font-semibold"
                        >
                          Düzenle
                        </button>{" "}
                        <button data-yaz="veri_yaz"
                          onClick={() => deleteProduction(r.id)}
                          className="bg-red-100 hover:bg-red-200 text-red-800 rounded-md px-2 py-0.5 text-xs font-semibold"
                        >
                          Sil
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {filteredRows.length === 0 && (
                  <tr>
                    <td colSpan={12} className="px-3 py-6 text-center text-slate-600">
                      Üretim kaydı bulunamadı. Üretim Takipte kayıt varsa Yenile butonuna basın.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {loading && (
            <p className="text-sm text-slate-500">Veriler yükleniyor...</p>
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
      <p className="text-xl font-bold text-slate-900">
        {Number(value || 0).toLocaleString("tr-TR")}
      </p>
    </div>
  );
}
