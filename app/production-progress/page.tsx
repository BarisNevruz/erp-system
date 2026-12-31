"use client";

import { useEffect, useRef, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { uretimYeniUstte } from "@/lib/siralama";
import { uretimeAlindiMi } from "@/lib/uretime-al";
import { exportXlsx, fileStamp, printRowsPdf } from "@/lib/export";
import { isProductionLate } from "@/lib/production-status";
import { useTatiller } from "@/components/TakvimSeridi";
import { kayitMesaisi, mesaiEki, useAracSaatleri } from "@/lib/mesai";
import CalismaAlani from "@/components/CalismaAlani";
import { tarihMetni } from "@/lib/takvim";
import { adamSaat, bosCalisma, calismaDolu, calismaHatasi, calismaUyarisi, faaliyetKaydet, hepsiniGetir, saatYaz } from "@/lib/calisma";
import AsamaDiyagrami from "@/components/AsamaDiyagrami";
import { ASAMALAR, durumOf, tumAsamalariGetir, uretimiTamamla, type AsamaKayit } from "@/lib/asama";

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
  active: boolean;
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
  const [rows, setRows] = useState<Row[]>([]);
  const [workers, setWorkers] = useState<Worker[]>([]);
  const formRef = useRef<HTMLDivElement>(null);
  const [selectedProductionId, setSelectedProductionId] = useState("");
  const [search, setSearch] = useState("");
  const [asamaSurum, setAsamaSurum] = useState(0);

  const [uretimDurumu, setUretimDurumu] = useState("Üretime Alındı");
  const [sonAsama, setSonAsama] = useState("Planlama");
  const [sorumlu, setSorumlu] = useState("");
  const [notlar, setNotlar] = useState("");
  const [baslamaTarihi, setBaslamaTarihi] = useState("");
  const [bitisTarihi, setBitisTarihi] = useState("");
  // Yapılan iş: kim, kaç saat. Günlük Faaliyet kaydı olarak yazılır.
  const [calismalar, setCalismalar] = useState(() => [bosCalisma()]);
  const [calismaTarihi, setCalismaTarihi] = useState(tarihMetni(new Date()));
  const [calismaMetni, setCalismaMetni] = useState("");
  const [toplamSaat, setToplamSaat] = useState<{ saat: number; mesai: number } | null>(null);
  const [saatSurum, setSaatSurum] = useState(0);
  const araclar = useAracSaatleri(saatSurum);
  const { harita: tatiller } = useTatiller();

  async function toplamOku(id: string) {
    setToplamSaat(null);
    const { data, error } = await hepsiniGetir((a, b) => supabase.from("production_assignments").select("id, actual_hours, fazla_mesai").eq("production_id", id).order("id", { ascending: true }).range(a, b));
    if (!error) setToplamSaat(data.reduce((t, x) => ({ saat: t.saat + Number(x.actual_hours || 0), mesai: t.mesai + Number(x.fazla_mesai || 0) }), { saat: 0, mesai: 0 }));
  }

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
    const istek3 = Promise.resolve(supabase
      .from("production_workers")
      .select("*")
      .eq("active", true)
      .order("full_name", { ascending: true }));
    const { data: orders, error: orderError } = await istek1;

    if (orderError) {
      alert("Müşteri siparişleri alınamadı: " + orderError.message);
      return;
    }

    const { data: productions, error: productionError } = await istek2;

    if (productionError) {
      alert("Üretim kayıtları alınamadı: " + productionError.message);
      return;
    }

    const { data: workerData } = await istek3;

    // Üretim girişleri yalnızca üretime alınmış kayıtlarla yapılır
    const combined =
  productions?.filter((p: Production) => uretimeAlindiMi(p.uretim_durumu)).map((p: Production) => {
    const linkedOrderId = p.customer_order_id || p.project_id;

    const order = orders?.find(
      (o: CustomerOrder) => String(o.id) === String(linkedOrderId)
    );

    return {
      ...p,
      order,
    };
  }) || [];

    setRows(uretimYeniUstte(combined));
    setWorkers(workerData || []);

    // Diyagramdan yapılan değişiklikler yüzde/durum/son aşamayı güncellediği için form da tazelenir.
    if (selectedProductionId) {
      const yeni = combined.find((r: Row) => r.id === selectedProductionId);
      if (yeni) {
        setUretimDurumu(yeni.uretim_durumu || "Üretime Alındı");
        setSonAsama(yeni.son_asama || "Planlama");
      }
    }
  }

  function selectProduction(id: string) {
    setSelectedProductionId(id);
    setCalismalar([bosCalisma()]);
    setCalismaMetni("");
    if (id) void toplamOku(id);

    const selected = rows.find((r) => r.id === id);

    if (!selected) return;

    setUretimDurumu(selected.uretim_durumu || "Üretime Alındı");
    setSonAsama(selected.son_asama || "Planlama");
    setSorumlu(selected.sorumlu || "");
    setNotlar(selected.notlar || "");
    setBaslamaTarihi(selected.baslama_tarihi || "");
    setBitisTarihi(selected.bitis_tarihi || "");
  }

  async function saveProgress() {
    if (!selectedProductionId) {
      alert("Lütfen üretim numarası seçiniz.");
      return;
    }

    const isl = calismalar.filter(calismaDolu).map((c) => ({ ...c, production_id: selectedProductionId, stage_name: c.stage_name || sonAsama }));
    const isVar = !!(isl.length || calismaMetni.trim()), isToplam = isl.reduce((t, c) => t + adamSaat(c), 0);
    if (isVar) {
      const h = isl.map(calismaHatasi).find(Boolean) || (!isl.length ? "İş bölümünü, yapanları ve kişi başı saati girin." : !calismaTarihi ? "Çalışma tarihini seçin." : "");
      if (h) return alert("Yapılan iş: " + h);
      const u = await calismaUyarisi(calismaTarihi, isl);
      if (u.hata) return alert("Önceki saatler okunamadı: " + u.hata);
      if (u.uyari && !confirm(u.uyari + "\n\nYine de kaydedilsin mi?")) return;
    }

    // Yüzde elle girilmez: aşama diyagramından hesaplanır, burada değiştirilmez.
    const finalStatus = uretimDurumu;

    // "Tamamlandı" / "Sevk Edildi" seçilirse tüm aşamalar da kapatılır; böylece durum, yüzde ve aşamalar birbirini tutar.
    if (finalStatus === "Tamamlandı" || finalStatus === "Sevk Edildi") {
      const secili = rows.find((r) => r.id === selectedProductionId);
      // Zaten bitmiş araca yalnız çalışma saati ekleniyorsa bitiş tarihi ve aşamalar değişmez.
      if (isVar && secili?.uretim_durumu === finalStatus && Number(secili?.uretim_yuzdesi) >= 100) {
        const fm = await isYaz(isl);
        if (fm === null) return;
        alert(`${saatYaz(isToplam)} adam-saat işlendi${mesaiEki(fm)}.`);
        loadData();
        return;
      }
      if (!confirm(`${secili?.uretim_no || "Bu üretim"} için tüm aşamalar "Yapıldı" yapılacak ve üretim Tamamlandı (Sevk) olacak. Devam edilsin mi?`)) return;
      const hata = await uretimiTamamla(selectedProductionId, secili?.uretim_no || "");
      if (hata) {
        alert(hata);
        return;
      }
      setAsamaSurum((v) => v + 1);
      const fm = isVar ? await isYaz(isl) : 0;
      if (fm === null) return;
      alert(isVar ? `Üretim tamamlandı olarak işaretlendi, ${saatYaz(isToplam)} adam-saat işlendi${mesaiEki(fm)}.` : "Üretim tamamlandı olarak işaretlendi.");
      loadData();
      return;
    }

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

    const fm = isVar ? await isYaz(isl) : 0;
    if (fm === null) return;
    alert(isVar ? `Üretim ilerlemesi güncellendi, ${saatYaz(isToplam)} adam-saat işlendi${mesaiEki(fm)}.` : "Üretim ilerlemesi güncellendi.");
    loadData();
  }

  /** Kaydedilen işin fazla mesaisini döndürür; kaydedilemezse null. */
  async function isYaz(isl: typeof calismalar) {
    const id = isl[0].production_id;
    const uretim_no = rows.find((r) => r.id === id)?.uretim_no || "";
    const r = await faaliyetKaydet(calismaTarihi, isl.map((c) => ({ metin: calismaMetni.trim() || `${uretim_no} ${c.stage_name}`, calisma: c })), [{ id, uretim_no, ad: "", son_asama: "" }]);
    if (r.hata) { alert("İlerleme kaydedildi ama çalışma saati kaydedilemedi: " + r.hata); return null; }
    setCalismalar([bosCalisma()]); setCalismaMetni(""); void toplamOku(id); setSaatSurum((v) => v + 1);
    return kayitMesaisi("faaliyet_id", r.idler);
  }

  async function tamamla(r: Row) {
    if (!confirm(`${r.uretim_no || "Bu üretim"} için tüm aşamalar "Yapıldı" yapılacak ve üretim Tamamlandı (Sevk) olacak. Devam edilsin mi?`)) return;
    const hata = await uretimiTamamla(r.id, r.uretim_no || "");
    if (hata) {
      alert(hata);
      return;
    }
    setAsamaSurum((v) => v + 1);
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

    void exportXlsx([{ name: "Üretim İlerlemesi", rows: exportRows }], "uretim-ilerlemesi-" + fileStamp());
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
    printRowsPdf("Üretim İlerlemesi", exportRows);
  }


  // Aşama raporu: her üretim için 13 aşamanın tamamı; "Yapılmadı" olanlar ayrıca listelenir.
  async function asamaRaporu(tur: "excel" | "pdf") {
    const { veri, hata } = await tumAsamalariGetir();
    if (hata) {
      alert("Aşama kayıtları alınamadı: " + hata);
      return;
    }
    const byProd = new Map<string, AsamaKayit[]>();
    veri.forEach((k) => {
      const l = byProd.get(k.production_id) || [];
      l.push(k);
      byProd.set(k.production_id, l);
    });

    const genis: Record<string, string | number>[] = [];
    const yapilmayanlar: Record<string, string | number>[] = [];
    const ozet: Record<string, string | number>[] = [];

    filteredRows.forEach((r) => {
      const kayitlar = byProd.get(r.id) || [];
      const kayitYok = kayitlar.length === 0;
      const d = new Map<string, string>();
      const tarih = new Map<string, string>();
      kayitlar.forEach((k) => {
        d.set(k.stage_name, durumOf(k));
        if (k.end_date) tarih.set(k.stage_name, k.end_date);
      });
      const durumuOf = (a: string) => (kayitYok ? "Kayıt yok" : d.get(a) || "Bekliyor");

      const yapildi = ASAMALAR.filter((a) => durumuOf(a) === "Yapıldı");
      const yapilmadi = ASAMALAR.filter((a) => durumuOf(a) === "Yapılmadı");
      const bekliyor = ASAMALAR.filter((a) => durumuOf(a) === "Bekliyor");

      const temel = {
        "Üretim No": r.uretim_no || "",
        Müşteri: r.order?.musteri || "",
        Ülke: r.order?.ulke || "",
        Proje: r.order?.proje_adi || "",
        Ürün: r.order?.urun_tipi || "",
        Termin: r.order?.termin_tarihi || "",
        "Üretim Durumu": r.uretim_durumu || "",
        "Üretim %": r.uretim_yuzdesi || 0,
      };

      const satir: Record<string, string | number> = { ...temel };
      ASAMALAR.forEach((a) => {
        satir[a] = durumuOf(a);
      });
      satir["Yapıldı (adet)"] = kayitYok ? "" : yapildi.length;
      satir["Yapılmadı (adet)"] = kayitYok ? "" : yapilmadi.length;
      satir["Bekliyor (adet)"] = kayitYok ? "" : bekliyor.length;
      satir["Yapılmayan Aşamalar"] = yapilmadi.join(", ");
      genis.push(satir);

      ozet.push({
        ...temel,
        "Yapıldı": kayitYok ? "Aşama kaydı yok" : yapildi.length,
        "Yapılmadı": kayitYok ? "" : yapilmadi.length,
        "Bekliyor": kayitYok ? "" : bekliyor.length,
        "Yapılmayan Aşamalar": yapilmadi.join(", "),
        "Bekleyen Aşamalar": kayitYok ? "" : bekliyor.join(", "),
      });

      yapilmadi.forEach((a) => {
        yapilmayanlar.push({
          "Üretim No": r.uretim_no || "",
          Müşteri: r.order?.musteri || "",
          Ülke: r.order?.ulke || "",
          Proje: r.order?.proje_adi || "",
          Ürün: r.order?.urun_tipi || "",
          Aşama: a,
          "İşaret Tarihi": tarih.get(a) || "",
        });
      });
    });

    if (tur === "excel") {
      void exportXlsx(
        [
          { name: "Aşama Durumları", rows: genis },
          { name: "Yapılmayan Aşamalar", rows: yapilmayanlar.length ? yapilmayanlar : [{ Bilgi: "Yapılmadı işaretli aşama yok." }] },
        ],
        "uretim-asama-raporu-" + fileStamp()
      );
    } else {
      printRowsPdf(
        "Üretim Aşama Raporu",
        ozet,
        `${filteredRows.length} üretim. Yapılmadı işaretli toplam aşama: ${yapilmayanlar.length}. "Aşama kaydı yok": bu üretim için aşama işaretlenmemiş.`
      );
    }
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
              Üretim İlerlemesi
            </h1>
            <p className="text-slate-500">
              Üretim numarası bazlı ilerleme, aşama, sorumlu ve not girişi.
            </p>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <Kpi title="Toplam Üretim" value={rows.length} />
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
            <Kpi title="Aktif Personel" value={workers.length} />
          </div>

          <div data-yaz="uretim_yaz" ref={formRef} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm scroll-mt-16">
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
                    {r.uretim_no} - {r.order?.musteri || "-"} -{" "}
                    {r.order?.proje_adi || "-"}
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

              <button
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
              <div className="mt-4 border border-blue-300 rounded-xl p-4">
                <h3 className="font-bold text-slate-900">Yapılan iş ve çalışanlar <span className="font-normal text-slate-600">(isteğe bağlı{toplamSaat !== null ? `, bu araca şimdiye kadar ${saatYaz(toplamSaat.saat)} adam-saat girilmiş${mesaiEki(toplamSaat.mesai)}` : ""})</span></h3>
                <div className="grid md:grid-cols-[180px_1fr] gap-3 my-3 text-sm font-semibold text-slate-900">
                  <label>Çalışma tarihi<input type="date" value={calismaTarihi} onChange={(e) => setCalismaTarihi(e.target.value)} className="w-full border border-slate-300 rounded-xl px-3 py-3 mt-2" /></label>
                  <label>Yapılan iş<input value={calismaMetni} onChange={(e) => setCalismaMetni(e.target.value)} placeholder="Örnek: Yan duvar sacları birleştirildi" className="w-full border border-slate-300 rounded-xl px-3 py-3 mt-2 font-normal" /></label>
                </div>
                {calismalar.map((c, i) => (
                  <div key={i} data-calisma={i + 1} className="mb-3">
                    <CalismaAlani deger={{ ...c, stage_name: c.stage_name || sonAsama }} onChange={(y) => setCalismalar((l) => l.map((x, j) => (j === i ? y : x)))} isler={[]} isSec={false} tarih={calismaTarihi} tatiller={tatiller} />
                    {calismalar.length > 1 && <button type="button" onClick={() => setCalismalar((l) => l.filter((_, j) => j !== i))} className="text-sm text-red-700 font-semibold mt-1">Bu satırı kaldır</button>}
                  </div>
                ))}
                <div className="flex flex-wrap items-center gap-3 text-sm font-semibold text-slate-900">
                  <button type="button" onClick={() => setCalismalar((l) => [...l, bosCalisma()])} className="bg-white border border-slate-300 rounded-xl px-4 py-2">+ İş bölümü ekle</button>
                  <span>Toplam: {saatYaz(calismalar.reduce((t, c) => t + adamSaat(c), 0))} adam-saat</span>
                </div>
                <p className="text-xs text-slate-600 mt-2">İlerlemeyi Kaydet&apos;e basınca Günlük Faaliyet&apos;e de yazılır. Aynı işi orada yeniden girmeyin.</p>
              </div>
            )}

            {selectedRow && (
              <div className="mt-4 bg-slate-50 border border-slate-200 rounded-xl p-4 text-sm text-slate-700">
                Seçilen üretim:{" "}
                <b>{selectedRow.uretim_no}</b> / {selectedRow.order?.musteri} /{" "}
                {selectedRow.order?.proje_adi} / {selectedRow.order?.urun_tipi}
              </div>
            )}

            {selectedRow && (
              <div className="mt-5 border-t border-slate-200 pt-4">
                <AsamaDiyagrami
                  key={selectedRow.id + ":" + asamaSurum}
                  productionId={selectedRow.id}
                  uretimNo={selectedRow.uretim_no || ""}
                  onChanged={loadData}
                />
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
              <button
                onClick={() => asamaRaporu("excel")}
                className="bg-teal-600 hover:bg-teal-700 text-white rounded-xl px-4 py-3 font-semibold"
              >
                Aşama Raporu (Excel)
              </button>
              <button
                onClick={() => asamaRaporu("pdf")}
                className="bg-fuchsia-700 hover:bg-fuchsia-800 text-white rounded-xl px-4 py-3 font-semibold"
              >
                Aşama Raporu (PDF)
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto">
            <table data-tf-page="15" className="w-full text-sm">
              <thead className="bg-slate-100 text-slate-700">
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
                        <button
                          onClick={() => tamamla(r)}
                          disabled={r.uretim_durumu === "Tamamlandı" && Number(r.uretim_yuzdesi) >= 100 && r.son_asama === "Sevk"}
                          className="bg-green-100 hover:bg-green-200 disabled:opacity-40 text-green-900 rounded-md px-2 py-0.5 text-xs font-semibold"
                        >
                          Tamamlandı
                        </button>{" "}
                        <button
                          onClick={() => {
                            selectProduction(r.id);
                            setTimeout(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
                          }}
                          className="bg-indigo-100 hover:bg-indigo-200 text-indigo-900 rounded-md px-2 py-0.5 text-xs font-semibold"
                        >
                          Düzenle
                        </button>{" "}
                        <button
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
