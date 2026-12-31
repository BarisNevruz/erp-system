"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { exportXlsx, fileStamp, printRowsPdf, type ExportRow } from "@/lib/export";
import { hepsiniGetir, saatYaz } from "@/lib/calisma";
import { isProductionDone } from "@/lib/production-status";

const GRUP = { arac: "Araç", proje: "Proje", urun: "Ürün tipi" } as const;
type Grup = keyof typeof GRUP;
type Arac = { id: string; no: string; musteri: string; proje: string; urun: string; durum: string; yuzde: number; bitti: boolean };
type Saat = { arac: Arac; tarih: string; asama: string; bolum: string; kisi: string; saat: number; mesai: number };
type Satir = { anahtar: string; ad: string; alt: string; araclar: Arac[]; calisilan: Arac[]; saatler: Saat[]; saat: number; mesai: number; son: string; ortalama: number; biten: number; bitenOrtalama: number | null };

const BOLUM_YOK = "İş bölümü seçilmemiş", ASAMA_YOK = "Aşama seçilmemiş";
const yuvarla = (n: number) => Math.round(n * 100) / 100;
const topla = (l: Saat[]) => l.reduce((t, x) => ({ saat: t.saat + x.saat, mesai: t.mesai + x.mesai }), { saat: 0, mesai: 0 });
const anahtarBul = (a: Arac, g: Grup) => (g === "arac" ? a.id : g === "proje" ? `${a.musteri}|${a.proje}` : a.urun);
/** Yalnız saat girilmiş işlemler; en çok saat alan üstte. */
function grupla(l: Saat[], f: (x: Saat) => string) {
  const m = new Map<string, Saat[]>();
  l.forEach((x) => m.set(f(x), [...(m.get(f(x)) || []), x]));
  return [...m.values()].map((s) => ({ ilk: s[0], ...topla(s), gun: new Set(s.map((x) => x.tarih)).size, arac: new Set(s.map((x) => x.arac.id)).size, kisiler: [...new Set(s.map((x) => x.kisi))] })).sort((a, b) => b.saat - a.saat);
}
const pay = (n: number, t: number) => (t ? Math.round((n / t) * 1000) / 10 : 0);

export default function AracAdamSaatPage() {
  const [araclar, setAraclar] = useState<Arac[]>([]);
  const [saatler, setSaatler] = useState<Saat[]>([]);
  const [aracsiz, setAracsiz] = useState(0);
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [grup, setGrup] = useState<Grup>("arac");
  const [ara, setAra] = useState("");
  const [durum, setDurum] = useState<"" | "biten" | "suren">("");
  const [secili, setSecili] = useState("");
  const dokum = useRef<HTMLDivElement>(null);

  async function yukle() {
    setYukleniyor(true);
    const [u, s, d] = await Promise.all([
      hepsiniGetir((a, b) => supabase.from("production_tracking").select("id, uretim_no, uretim_durumu, uretim_yuzdesi, customer_order_id, project_id").order("id", { ascending: true }).range(a, b)),
      hepsiniGetir((a, b) => supabase.from("customer_orders").select("id, musteri, proje_adi, urun_tipi").order("id", { ascending: true }).range(a, b)),
      hepsiniGetir((a, b) => supabase.from("production_assignments").select("*, production_workers(full_name, name)").gt("actual_hours", 0).order("id", { ascending: true }).range(a, b)),
    ]);
    const e = u.error || s.error || d.error;
    setHata(e?.message || "");
    setYukleniyor(false);
    if (e) return;
    const sip = new Map(s.data.map((x) => [x.id, x]));
    const m = new Map<string, Arac>(u.data.map((x) => {
      const o = sip.get(x.customer_order_id) || sip.get(x.project_id);
      return [x.id, { id: x.id, no: x.uretim_no || "Numarasız", musteri: o?.musteri || "", proje: o?.proje_adi || "Projesi yazılmamış", urun: o?.urun_tipi || "Ürün tipi yazılmamış", durum: x.uretim_durumu || "", yuzde: Number(x.uretim_yuzdesi || 0), bitti: isProductionDone(x.uretim_durumu, x.uretim_yuzdesi) }];
    }));
    let bos = 0;
    const l: Saat[] = [];
    d.data.forEach((x) => {
      const arac = m.get(x.production_id), saat = Number(x.actual_hours);
      if (!arac) { bos += saat; return; }
      l.push({ arac, saat, mesai: Number(x.fazla_mesai || 0), tarih: String(x.work_date || "").slice(0, 10), asama: x.stage_name || ASAMA_YOK, bolum: x.is_kolu || BOLUM_YOK, kisi: x.production_workers?.full_name || x.production_workers?.name || (x.kisi_sayisi ? `Adı yazılmamış (${x.kisi_sayisi} kişi)` : "Silinmiş personel") });
    });
    setAraclar([...m.values()]);
    setSaatler(l);
    setAracsiz(bos);
  }
  useEffect(() => { void yukle(); }, []);

  const satirlar = useMemo<Satir[]>(() => {
    const uygun = (a: Arac) => !durum || (durum === "biten") === a.bitti;
    const hepsi = new Map<string, Arac[]>(), dolu = new Map<string, Saat[]>();
    araclar.filter(uygun).forEach((a) => { const k = anahtarBul(a, grup); const l = hepsi.get(k); if (l) l.push(a); else hepsi.set(k, [a]); });
    saatler.filter((x) => uygun(x.arac)).forEach((x) => { const k = anahtarBul(x.arac, grup); const l = dolu.get(k); if (l) l.push(x); else dolu.set(k, [x]); });
    return [...dolu].map(([anahtar, l]) => {
      const a = l[0].arac, t = topla(l), calisilan = [...new Set(l.map((x) => x.arac))].sort((x, y) => x.no.localeCompare(y.no, "tr", { numeric: true })), biten = calisilan.filter((x) => x.bitti), bs = topla(l.filter((x) => x.arac.bitti));
      return {
        anahtar, araclar: hepsi.get(anahtar) || [], calisilan, saatler: l, ...t, son: l.reduce((m, x) => (x.tarih > m ? x.tarih : m), ""), ortalama: t.saat / calisilan.length, biten: biten.length, bitenOrtalama: biten.length ? bs.saat / biten.length : null,
        ad: grup === "arac" ? a.no : grup === "proje" ? a.proje : a.urun,
        alt: grup === "arac" ? [a.musteri, a.proje, a.urun].filter(Boolean).join(" · ") : grup === "proje" ? a.musteri : "",
      };
    }).sort((a, b) => b.son.localeCompare(a.son) || b.saat - a.saat);
  }, [araclar, saatler, grup, durum]);

  const q = ara.trim().toLocaleLowerCase("tr-TR");
  const liste = satirlar.filter((s) => !q || `${s.ad} ${s.alt} ${s.calisilan.map((a) => a.no).join(" ")}`.toLocaleLowerCase("tr-TR").includes(q));
  const top = liste.reduce((t, x) => ({ saat: t.saat + x.saat, mesai: t.mesai + x.mesai }), { saat: 0, mesai: 0 });
  const acik = satirlar.find((s) => s.anahtar === secili);

  function ac(k: string) {
    setSecili(k);
    requestAnimationFrame(() => dokum.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }

  const listeSatiri = (s: Satir): ExportRow => grup === "arac"
    ? { "Üretim no": s.ad, Müşteri: s.calisilan[0].musteri, Proje: s.calisilan[0].proje, "Ürün tipi": s.calisilan[0].urun, Durum: s.calisilan[0].durum, "Üretim %": s.calisilan[0].yuzde, "Son çalışma": s.son, "Adam-saat": yuvarla(s.saat), "Normal saat": yuvarla(s.saat - s.mesai), "Fazla mesai": yuvarla(s.mesai) }
    : { ...(grup === "proje" ? { Müşteri: s.alt, Proje: s.ad } : { "Ürün tipi": s.ad }), "Araç sayısı": s.araclar.length, "Saat girilen araç": s.calisilan.length, "Son çalışma": s.son, "Adam-saat": yuvarla(s.saat), "Normal saat": yuvarla(s.saat - s.mesai), "Fazla mesai": yuvarla(s.mesai), "Araç başına ortalama": yuvarla(s.ortalama), "Biten araç": s.biten, "Biten araç ortalaması": s.bitenOrtalama === null ? "" : yuvarla(s.bitenOrtalama) };
  const islemler = (l: Saat[]) => grupla(l, (x) => x.asama + "|" + x.bolum);
  const islemSatirlari = (l: Saat[]): ExportRow[] => { const t = topla(l).saat; return islemler(l).map((r) => ({ Aşama: r.ilk.asama, "İş bölümü": r.ilk.bolum, Yapanlar: r.kisiler.join(", "), Gün: r.gun, "Adam-saat": yuvarla(r.saat), "Normal saat": yuvarla(r.saat - r.mesai), "Fazla mesai": yuvarla(r.mesai), "Pay %": pay(r.saat, t) })); };
  const dokumSatirlari = (l: Saat[]): ExportRow[] => [...l].sort((a, b) => b.tarih.localeCompare(a.tarih)).map((x) => ({ Tarih: x.tarih, "Üretim no": x.arac.no, Müşteri: x.arac.musteri, Proje: x.arac.proje, "Ürün tipi": x.arac.urun, Aşama: x.asama, "İş bölümü": x.bolum, Kişi: x.kisi, "Adam-saat": x.saat, "Normal saat": yuvarla(x.saat - x.mesai), "Fazla mesai": x.mesai }));
  /** Satır başına, saat girilen işlemler yan yana. Yapılmayan işlem boş kalır. */
  const yanYana = (alan: "asama" | "bolum"): ExportRow[] => { const k = grupla(liste.flatMap((s) => s.saatler), (x) => x[alan]).map((r) => r.ilk[alan]); return liste.map((s) => ({ [GRUP[grup]]: s.ad, ...(s.alt ? { Bilgi: s.alt } : {}), ...Object.fromEntries(k.map((ad) => { const n = topla(s.saatler.filter((x) => x[alan] === ad)).saat; return [ad, n ? yuvarla(n) : ""]; })), "Toplam adam-saat": yuvarla(s.saat), "Bunun fazla mesaisi": yuvarla(s.mesai) })); };
  const bosUyari = () => alert("Listede saat girilmiş kayıt yok.");
  const dosyaAdi = (s: Satir) => `adam-saat-${s.ad.replace(/[^\p{L}\p{N}-]+/gu, "-")}-${fileStamp()}`;

  const kucuk = "px-2 py-1 text-right whitespace-nowrap";
  const Dagilim = ({ baslik, l, f, t }: { baslik: string; l: Saat[]; f: (x: Saat) => string; t: number }) => (
    <div>
      <h3 className="font-bold text-sm mb-1">{baslik}</h3>
      <ul className="space-y-1.5 text-sm">
        {grupla(l, f).map((r) => (
          <li key={f(r.ilk)}>
            <div className="flex justify-between gap-2"><span>{f(r.ilk)}</span><b className="whitespace-nowrap">{saatYaz(r.saat)} saat · %{saatYaz(pay(r.saat, t))}</b></div>
            <div className="h-1.5 rounded bg-slate-200"><div className="h-1.5 rounded bg-blue-600" style={{ width: `${pay(r.saat, t)}%` }} /></div>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-100 flex text-slate-900">
      <Sidebar />
      <section className="flex-1 min-w-0 p-4 overflow-x-hidden space-y-3">
        <div>
          <h1 className="text-2xl font-bold">Araç Adam-Saat</h1>
          <p className="text-slate-600 text-sm">Her aracın, projenin ve ürün tipinin başından beri girilen bütün saatleri. Saat girilmemiş araç ve işlem gösterilmez.</p>
        </div>
        {hata && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-3 text-sm">Veri okunamadı: {hata}</p>}

        <div className="flex flex-wrap gap-2 items-center text-sm">
          <span className="flex gap-1">{(Object.keys(GRUP) as Grup[]).map((g) => <button key={g} type="button" aria-pressed={grup === g} onClick={() => { setGrup(g); setSecili(""); }} className={`border rounded-md px-3 py-1 font-semibold ${grup === g ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-300"}`}>{GRUP[g]}</button>)}</span>
          <select aria-label="Araç durumu" value={durum} onChange={(e) => setDurum(e.target.value as typeof durum)} className="border border-slate-300 bg-white rounded-md px-2 py-1"><option value="">Bütün araçlar</option><option value="biten">Yalnız biten araçlar</option><option value="suren">Yalnız süren araçlar</option></select>
          <input aria-label="Araç adam-saat listesinde ara" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Üretim no, müşteri, proje, ürün ara" className="border border-slate-300 bg-white rounded-md px-3 py-1 min-w-[16rem]" />
          <button type="button" onClick={() => void yukle()} className="border border-slate-300 bg-white rounded-md px-3 py-1 font-semibold">Yenile</button>
          <span className="flex gap-1 ml-auto">
            <button type="button" data-yaz="disa_aktar" className="bg-emerald-600 text-white rounded-md px-3 py-1 font-semibold" onClick={() => liste.length ? void exportXlsx([{ name: GRUP[grup] + " bazında", rows: liste.map(listeSatiri) }, { name: "Aşamalar yan yana", rows: yanYana("asama") }, { name: "İş bölümleri yan yana", rows: yanYana("bolum") }, { name: "İşlemler", rows: liste.flatMap((s) => islemSatirlari(s.saatler).map((r) => ({ [GRUP[grup]]: s.ad, ...r }))) }, { name: "Döküm", rows: dokumSatirlari(liste.flatMap((s) => s.saatler)) }], `${grup}-adam-saat-${fileStamp()}`) : bosUyari()}>Excel indir</button>
            <button type="button" data-yaz="disa_aktar" className="bg-rose-600 text-white rounded-md px-3 py-1 font-semibold" onClick={() => liste.length ? printRowsPdf(`${GRUP[grup]} bazında adam-saat`, liste.map(listeSatiri), `Toplam ${saatYaz(top.saat)} adam-saat, bunun ${saatYaz(top.mesai)} saati fazla mesai.`) : bosUyari()}>PDF indir</button>
          </span>
        </div>

        {acik && (
          <div ref={dokum} data-arac-dokum className="bg-white border border-blue-300 rounded-2xl p-4 space-y-4 scroll-mt-24">
            <div className="flex flex-wrap items-start gap-2 text-sm">
              <div className="mr-auto">
                <h2 className="text-lg font-bold">{acik.ad}: {saatYaz(acik.saat)} adam-saat</h2>
                {acik.alt && <p className="text-slate-600">{acik.alt}</p>}
                <p>Normal {saatYaz(acik.saat - acik.mesai)} saat, <b className="text-orange-800">fazla mesai {saatYaz(acik.mesai)} saat</b>{grup === "arac" ? ` · ${acik.calisilan[0].durum || "Durum yok"}, %${acik.calisilan[0].yuzde}` : ` · ${acik.calisilan.length} araç, araç başına ortalama ${saatYaz(acik.ortalama)} saat`}</p>
              </div>
              <button type="button" data-yaz="disa_aktar" className="bg-emerald-600 text-white rounded-md px-3 py-1 font-semibold" onClick={() => void exportXlsx([{ name: "İşlemler", rows: islemSatirlari(acik.saatler) }, ...(grup === "arac" ? [] : [{ name: "Araçlar", rows: acik.calisilan.map((a) => { const t = topla(acik.saatler.filter((x) => x.arac === a)); return { "Üretim no": a.no, Müşteri: a.musteri, Proje: a.proje, "Ürün tipi": a.urun, Durum: a.durum, "Adam-saat": yuvarla(t.saat), "Fazla mesai": yuvarla(t.mesai) }; }) }]), { name: "Döküm", rows: dokumSatirlari(acik.saatler) }], dosyaAdi(acik))}>Dökümü Excel indir</button>
              <button type="button" data-yaz="disa_aktar" className="bg-rose-600 text-white rounded-md px-3 py-1 font-semibold" onClick={() => printRowsPdf(`${acik.ad} adam-saat dökümü`, islemSatirlari(acik.saatler), `${acik.alt ? acik.alt + ". " : ""}Toplam ${saatYaz(acik.saat)} adam-saat, bunun ${saatYaz(acik.mesai)} saati fazla mesai.`)}>Dökümü PDF indir</button>
              <button type="button" className="border border-slate-300 rounded-md px-3 py-1 font-semibold" onClick={() => setSecili("")}>Kapat</button>
            </div>
            <div className="overflow-x-auto">
              <table data-tf-skip="1" className="w-full text-sm">
                <thead className="bg-slate-50 text-slate-700"><tr>{["Aşama", "İş bölümü", "Yapanlar", "Gün", "Adam-saat", "Normal saat", "Fazla mesai", "Pay"].map((h, i) => <th key={h} className={`px-2 py-1 ${i > 2 ? "text-right" : "text-left"}`}>{h}</th>)}</tr></thead>
                <tbody>
                  {islemler(acik.saatler).map((r) => (
                    <tr key={r.ilk.asama + r.ilk.bolum} className="border-t border-slate-100"><td className="px-2 py-1 font-semibold">{r.ilk.asama}</td><td className="px-2 py-1">{r.ilk.bolum}</td><td className="px-2 py-1">{r.kisiler.join(", ")}</td><td className={kucuk}>{r.gun}</td><td className={kucuk + " font-bold"}>{saatYaz(r.saat)}</td><td className={kucuk}>{saatYaz(r.saat - r.mesai)}</td><td className={kucuk + " font-bold text-orange-800"}>{r.mesai ? saatYaz(r.mesai) : "-"}</td><td className={kucuk}>%{saatYaz(pay(r.saat, acik.saat))}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <Dagilim baslik="Aşamalara göre" l={acik.saatler} f={(x) => x.asama} t={acik.saat} />
              <Dagilim baslik="İş bölümlerine göre" l={acik.saatler} f={(x) => x.bolum} t={acik.saat} />
              {grup === "arac" ? <Dagilim baslik="Kişilere göre" l={acik.saatler} f={(x) => x.kisi} t={acik.saat} /> : <Dagilim baslik="Araçlara göre" l={acik.saatler} f={(x) => x.arac.no} t={acik.saat} />}
            </div>
          </div>
        )}

        <p className="text-sm font-semibold">{liste.length} {GRUP[grup].toLocaleLowerCase("tr-TR")} · {saatYaz(top.saat)} adam-saat, <span className="text-orange-800">{saatYaz(top.mesai)} saati fazla mesai</span></p>
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table key={grup} data-tf-page="15" className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-700"><tr>{(grup === "arac" ? ["Üretim no", "Müşteri", "Proje", "Ürün tipi", "Durum"] : grup === "proje" ? ["Proje", "Müşteri", "Araç"] : ["Ürün tipi", "Araç"]).map((h) => <th key={h} className="px-2 py-1.5 text-left">{h}</th>)}{["Son çalışma", "Adam-saat", "Normal saat", "Fazla mesai", ...(grup === "arac" ? [] : ["Araç başına ortalama", "Biten araç ortalaması"])].map((h) => <th key={h} className="px-2 py-1.5 text-right">{h}</th>)}</tr></thead>
            <tbody>
              {liste.map((s) => {
                const a = s.calisilan[0], c = "px-2 py-1.5";
                return (
                  <tr key={s.anahtar} onClick={() => ac(s.anahtar)} className={`border-t border-slate-100 cursor-pointer hover:bg-blue-50 ${secili === s.anahtar ? "bg-blue-50" : ""}`}>
                    <td className={c}><button type="button" className="font-semibold text-blue-700 underline text-left" title="Dökümü aç">{s.ad}</button></td>
                    {grup === "arac" ? <><td className={c}>{a.musteri}</td><td className={c}>{a.proje}</td><td className={c}>{a.urun}</td><td className={c}>{a.durum}</td></> : <>{grup === "proje" && <td className={c}>{s.alt}</td>}<td className={c} title="Saat girilen araç / toplam araç">{s.calisilan.length} / {s.araclar.length}</td></>}
                    <td className={c + " text-right whitespace-nowrap"}>{s.son.split("-").reverse().join(".")}</td>
                    <td className={c + " text-right font-bold"}>{saatYaz(s.saat)}</td>
                    <td className={c + " text-right"}>{saatYaz(s.saat - s.mesai)}</td>
                    <td className={c + " text-right font-bold text-orange-800"}>{s.mesai ? saatYaz(s.mesai) : "-"}</td>
                    {grup !== "arac" && <><td className={c + " text-right"}>{saatYaz(s.ortalama)}</td><td className={c + " text-right"}>{s.bitenOrtalama === null ? "-" : `${saatYaz(s.bitenOrtalama)} (${s.biten} araç)`}</td></>}
                  </tr>
                );
              })}
              {!liste.length && <tr><td colSpan={9} className="p-6 text-center text-slate-600">{yukleniyor ? "Yükleniyor..." : saatler.length ? "Aramaya uyan kayıt yok." : "Henüz araca saat girilmemiş. Saatleri Veri Girişi > Günlük Faaliyet'ten girin."}</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-600">Ortalama yalnız saat girilmiş araçlardan alınır. Teklifte biten araç ortalamasını kullanın; süren aracın saati henüz tamamlanmamıştır.{aracsiz ? ` Araca bağlanmamış ${saatYaz(aracsiz)} saat burada yoktur, Kapasite Planlama'da görünür.` : ""}</p>
      </section>
    </main>
  );
}
