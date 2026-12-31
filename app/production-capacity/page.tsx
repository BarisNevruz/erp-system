"use client";

import Sidebar from "@/components/Sidebar";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { yeniUstte } from "@/lib/siralama";
import { tarihMetni } from "@/lib/takvim";
import { uretimeAlindiMi } from "@/lib/uretime-al";
import TakvimSeridi, { useTatiller } from "@/components/TakvimSeridi";
import AdamSaatOzeti from "@/components/AdamSaatOzeti";
import { CALISMA_ASAMALARI, hepsiniGetir } from "@/lib/calisma";
import { saatYaz } from "@/lib/calisma";
import { MESAI_TURU } from "@/lib/mesai";
import { useIsKollari } from "@/lib/is-kollari";
import TatilCalismalari from "@/components/TatilCalismalari";
import { GUN_RENGI, gunAciklamasi, gunTuru } from "@/lib/takvim";

export default function ProductionCapacityPage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [isAdlari, setIsAdlari] = useState<Map<string, string>>(new Map());
  const [workers, setWorkers] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);

  const [projectId, setProjectId] = useState("");
  const [workerId, setWorkerId] = useState("");
  const [stageName, setStageName] = useState("");
  const [isKolu, setIsKolu] = useState("");
  const { adlar: isKollari } = useIsKollari();
  const [workDate, setWorkDate] = useState(
    tarihMetni(new Date())
  );
  const [plannedHours, setPlannedHours] = useState("");
  const [actualHours, setActualHours] = useState("");

  const { harita } = useTatiller();
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);

  useEffect(() => {
    veriGetir();
  }, []);

  async function veriGetir() {
    // Sorgular birbirini beklemeden aynı anda gider.
    const istek1 = Promise.resolve(hepsiniGetir((a, b) => supabase
      .from("production_tracking")
      .select("id, uretim_no, uretim_durumu, customer_order_id")
      .order("uretim_no", { ascending: false })
      .order("id", { ascending: true })
      .range(a, b)));
    const istek2 = Promise.resolve(hepsiniGetir((a, b) => supabase
      .from("customer_orders")
      .select("id, musteri, proje_adi, siparis_tarihi")
      .order("id", { ascending: true })
      .range(a, b)));
    const istek3 = Promise.resolve(supabase
      .from("production_workers")
      .select("*")
      .eq("active", true));
    const istek4 = Promise.resolve(hepsiniGetir((x, y) => supabase
      .from("production_assignments")
      .select("*, production_tracking(uretim_no), production_workers(full_name, name)")
      .order("work_date", { ascending: false })
      .order("id", { ascending: true })
      .range(x, y)));
    setYukleniyor(true);
    const hatalar: string[] = [];

    // Planlanacak işler: tamamlanmamış üretim kayıtları (Üretim Takip).
    const { data: u, error: e1 } = await istek1;
    if (e1) hatalar.push("Üretim kayıtları: " + e1.message);

    const { data: siparisler } = await istek2;
    const sMap = new Map<string, any>(siparisler.map((x: any) => [x.id, x]));
    const adli = yeniUstte(u, (x: any) => sMap.get(x.customer_order_id)?.siparis_tarihi, (x: any) => x.uretim_no).map((x: any) => {
      const sp = sMap.get(x.customer_order_id);
      const ek = [sp?.musteri, sp?.proje_adi].filter(Boolean).join(" · ");
      return { ...x, ad: `${x.uretim_no || "-"}${ek ? " · " + ek : ""}` };
    });
    setIsAdlari(new Map(adli.map((x: any) => [x.id, x.ad])));
    const liste = adli.filter((x: any) => uretimeAlindiMi(x.uretim_durumu) && x.uretim_durumu !== "Tamamlandı");

    const { data: w, error: e2 } = await istek3;
    if (e2) hatalar.push("Personel: " + e2.message);

    const { data: a, error: e3 } = await istek4;
    if (e3) hatalar.push("Planlar: " + e3.message);

    setProjects(liste);
    setWorkers(w || []);
    setAssignments(a || []);
    setHata(hatalar.join(" | "));
    setYukleniyor(false);
  }

  async function kaydet() {
    if (!projectId || !workerId) {
      alert("Proje ve personel seçiniz.");
      return;
    }
    if (!workDate) return alert("Çalışma tarihi seçiniz.");
    if (!isKolu) return alert("İş bölümü seçiniz.");
    if (!["is", "arife"].includes(gunTuru(workDate, harita)) && !confirm(`${workDate.split("-").reverse().join(".")}: ${gunAciklamasi(workDate, harita)}. Tatil günü çalışması olarak kaydedilsin mi?`)) return;

    const { error } = await supabase
      .from("production_assignments")
      .insert([
        {
          production_id: projectId,
          worker_id: workerId,
          stage_name: stageName,
          is_kolu: isKolu,
          work_date: workDate,
          planned_hours: Number(plannedHours || 0),
          actual_hours: Number(actualHours || 0),
        },
      ]);

    if (error) {
      alert(error.message);
      return;
    }

    setPlannedHours("");
    setActualHours("");
    setStageName("");

    veriGetir();
  }

  async function sil(id: string) {
    if (!confirm("Kaydı silmek istiyor musunuz?")) return;

    const { error } = await supabase
      .from("production_assignments")
      .delete()
      .eq("id", id);
    if (error) {
      alert("Silinemedi: " + error.message);
      return;
    }

    veriGetir();
  }

  const toplamPlanlanan = assignments.reduce(
    (t, x) => t + Number(x.planned_hours || 0),
    0
  );

  const toplamGerceklesen = assignments.reduce(
    (t, x) => t + Number(x.actual_hours || 0),
    0
  );

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-4 md:p-8">
        <div className="max-w-7xl mx-auto bg-white rounded-2xl border border-slate-200 p-8">

          <h1 className="text-3xl font-bold">
            Üretim Kapasite Planlama
          </h1>

          <p className="text-slate-600 mt-2">
            Personel bazlı adam/saat planlama
          </p>

          {hata && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              Veri okunamadı: {hata}
            </p>
          )}
          {yukleniyor && <p className="mt-4 text-sm text-slate-500">Yükleniyor...</p>}

          <div className="grid md:grid-cols-5 gap-4 mt-8">

            <Kpi
              title="Toplam Kayıt"
              value={assignments.length}
            />

            <Kpi
              title="Planlanan Saat"
              value={toplamPlanlanan}
            />

            <Kpi
              title="Gerçekleşen Saat"
              value={toplamGerceklesen}
            />

            <Kpi
              title="Fazla Mesai (saat)"
              value={saatYaz(assignments.reduce((t, x) => t + Number(x.fazla_mesai || 0), 0))}
            />

            <Kpi
              title="Aktif Personel"
              value={workers.length}
            />

          </div>

          <div className="mt-6 space-y-3">
            <TakvimSeridi />
            <AdamSaatOzeti satirlar={assignments.map((a) => ({ tarih: a.work_date, is: isAdlari.get(a.production_id) || "Araçla ilgili olmayan iş", asama: a.stage_name || "Aşama seçilmemiş", bolum: a.is_kolu || "İş bölümü seçilmemiş", kisi: a.production_workers?.full_name || a.production_workers?.name || (a.kisi_sayisi ? `Adı yazılmamış (${a.kisi_sayisi} kişi)` : "Silinmiş personel"), saat: Number(a.actual_hours || 0), mesai: Number(a.fazla_mesai || 0), tur: gunTuru(a.work_date, harita) }))} />
            <TatilCalismalari yenile={assignments.length} />
          </div>

          <div data-yaz="veri_yaz" className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-8 [&>*]:min-w-0">

            <select
              value={projectId}
              onChange={(e) =>
                setProjectId(e.target.value)
              }
              className="border border-slate-300 rounded-xl p-3"
            >
              <option value="">
                Üretim Kaydı Seçiniz
              </option>

              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.ad}
                </option>
              ))}
            </select>

            <select
              value={workerId}
              onChange={(e) =>
                setWorkerId(e.target.value)
              }
              className="border border-slate-300 rounded-xl p-3"
            >
              <option value="">
                Personel Seçiniz
              </option>

              {workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.full_name || w.name}
                </option>
              ))}
            </select>

            <select value={stageName} onChange={(e) => setStageName(e.target.value)} className="border border-slate-300 rounded-xl p-3">
              <option value="">Aşama Seçiniz</option>
              {CALISMA_ASAMALARI.map((x) => <option key={x}>{x}</option>)}
            </select>

            <select value={isKolu} onChange={(e) => setIsKolu(e.target.value)} className="border border-slate-300 rounded-xl p-3">
              <option value="">İş Bölümü Seçiniz</option>
              {isKollari.map((x) => <option key={x}>{x}</option>)}
            </select>

            <input
              type="date"
              value={workDate}
              onChange={(e) =>
                setWorkDate(e.target.value)
              }
              className="border border-slate-300 rounded-xl p-3"
            />

            <input
              type="number"
              value={plannedHours}
              onChange={(e) =>
                setPlannedHours(e.target.value)
              }
              placeholder="Planlanan Saat"
              className="border border-slate-300 rounded-xl p-3"
            />

            <input
              type="number"
              value={actualHours}
              onChange={(e) =>
                setActualHours(e.target.value)
              }
              placeholder="Gerçekleşen Saat"
              className="border border-slate-300 rounded-xl p-3"
            />

          </div>

          {workDate && gunTuru(workDate, harita) !== "is" && (
            <p className={`mt-3 inline-block border rounded-md px-3 py-1 text-sm font-semibold ${GUN_RENGI[gunTuru(workDate, harita)]}`}>Seçilen gün: {gunAciklamasi(workDate, harita)}</p>
          )}
          <div />
          <button data-yaz="veri_yaz"
            onClick={kaydet}
            className="mt-6 bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl"
          >
            Kaydet
          </button>

          <div className="overflow-x-auto mt-10">
            <table data-tf-page="15" className="w-full border border-slate-300">
              <thead className="bg-slate-800 text-white">
                <tr>
                  <th className="border p-3">Tarih</th>
                  <th className="border p-3">Üretim</th>
                  <th className="border p-3">Personel</th>
                  <th className="border p-3">Aşama</th>
                  <th className="border p-3">İş bölümü</th>
                  <th className="border p-3">Plan</th>
                  <th className="border p-3">Gerçek</th>
                  <th className="border p-3">Fazla mesai</th>
                  <th className="border p-3">Nereden girildi</th>
                  <th className="border p-3">İşlem</th>
                </tr>
              </thead>

              <tbody>
                {assignments.map((a) => (
                  <tr key={a.id}>
                    <td className="border p-3">
                      {a.work_date}
                      {a.work_date && gunTuru(a.work_date, harita) !== "is" && (
                        <span className={`ml-2 border rounded px-1.5 py-0.5 text-xs whitespace-nowrap ${GUN_RENGI[gunTuru(a.work_date, harita)]}`}>{gunAciklamasi(a.work_date, harita)}</span>
                      )}
                    </td>

                    <td className="border p-3">
                      {a.production_tracking?.uretim_no || "-"}
                    </td>

                    <td className="border p-3">
                      {a.production_workers?.full_name || a.production_workers?.name || (a.kisi_sayisi ? `${a.kisi_sayisi} kişi` : "-")}
                    </td>

                    <td className="border p-3">
                      {a.stage_name}
                    </td>

                    <td className="border p-3">{a.is_kolu || "-"}</td>

                    <td className="border p-3">
                      {a.planned_hours}
                    </td>

                    <td className="border p-3">
                      {a.actual_hours}
                    </td>

                    <td className="border p-3 font-semibold text-orange-800" title={Number(a.fazla_mesai) ? MESAI_TURU[gunTuru(a.work_date, harita)] : undefined}>{Number(a.fazla_mesai) ? saatYaz(Number(a.fazla_mesai)) : "-"}</td>

                    <td className="border p-3">{a.faaliyet_id ? "Günlük Faaliyet" : a.alan_kaydi_id ? "Üretim Planlama" : "Bu sayfa"}</td>

                    <td className="border p-3">
                      {a.faaliyet_id || a.alan_kaydi_id ? <span className="text-sm text-slate-600">Girildiği yerden düzeltin</span> : <button data-yaz="veri_yaz"
                        onClick={() => sil(a.id)}
                        className="bg-red-600 text-white px-3 py-1 rounded-lg"
                      >
                        Sil
                      </button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

        </div>
      </section>
    </main>
  );
}

function Kpi({
  title,
  value,
}: {
  title: string;
  value: number | string;
}) {
  return (
    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5">
      <p className="text-slate-600">
        {title}
      </p>

      <p className="text-3xl font-bold mt-2">
        {value}
      </p>
    </div>
  );
}