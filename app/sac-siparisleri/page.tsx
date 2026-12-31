"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { yeniUstte } from "@/lib/siralama";
import SacDuzenle from "@/components/SacDuzenle";
import { exportXlsx } from "@/lib/export";
import { HalkaGrafik, YatayCubuk } from "@/components/Grafikler";

type SacSiparis = {
  id: string;
  mail_tarihi: string | null;
  musteri: string | null;
  siparis: string | null;
  arac_adedi: number | null;
  imalat_no: string | null;
  siyah_sac_kg: number | null;
  mc700_strenx_kg: number | null;
  hardox_kg: number | null;
  crni_kg: number | null;
  aluminyum_kg: number | null;
  diger_kg: number | null;
  toplam_kg: number | null;
  urun_belirsiz_kg?: number | null;
  notlar: string | null;
  is_emri_no: string | null;
  customer_order_id?: string | null;
  /** "genel": kendi atölyemiz için, siparişi yok */
  kullanim?: string | null;
  /** Mail kaydı yoksa kilolar proje siparişinden gelir */
  kaynak?: "Mail" | "Proje siparişi";
};

type EkKesim = {
  id: string;
  mail_tarihi: string | null;
  proje: string | null;
  parca: string | null;
  adet_metni: string | null;
  kalinlik_malzeme: string | null;
};

const MALZEMELER: { key: keyof SacSiparis; ad: string; renk: string }[] = [
  { key: "siyah_sac_kg", ad: "Siyah sac", renk: "#60a5fa" },
  { key: "mc700_strenx_kg", ad: "MC700 / Strenx", renk: "#4ade80" },
  { key: "hardox_kg", ad: "Hardox / NM450", renk: "#f87171" },
  { key: "crni_kg", ad: "Paslanmaz", renk: "#fbbf24" },
  { key: "aluminyum_kg", ad: "Alüminyum", renk: "#a78bfa" },
  { key: "diger_kg", ad: "Diğer", renk: "#94a3b8" },
];

const kg = (v: unknown) => (v === null || v === undefined || v === "" ? "-" : Number(v).toLocaleString("tr-TR", { maximumFractionDigits: 2 }));

async function hepsi(tablo: string) {
  const tum: any[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from(tablo)
      .select("*")
      .order("mail_tarihi", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    tum.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return tum;
}

export default function SacSiparisleriPage() {
  const [sekme, setSekme] = useState<"siparis" | "genel" | "ek">("siparis");
  const [siparisler, setSiparisler] = useState<SacSiparis[]>([]);
  const [ekler, setEkler] = useState<EkKesim[]>([]);
  const [arama, setArama] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);
  const [hata, setHata] = useState("");
  const [duzenle, setDuzenle] = useState<SacSiparis | null>(null);
  const [surum, setSurum] = useState(0);

  useEffect(() => {
    (async () => {
      try {
        const [a, b, p, o] = await Promise.all([
          hepsi("sac_siparisleri"),
          hepsi("ek_kesimler"),
          supabase.from("project_orders").select("*").not("customer_order_id", "is", null),
          supabase.from("customer_orders").select("id, siparis_no, is_emri_no"),
        ]);
        if (p.error || o.error) throw new Error((p.error || o.error).message);
        // Aynı siparişin sac maili varsa proje siparişi eklenmez; kilo iki kez sayılmaz.
        const mailli = new Set(a.map((x: SacSiparis) => x.customer_order_id).filter(Boolean));
        const sipOf = new Map<string, any>((o.data || []).map((x: any) => [x.id, x]));
        const projeden: SacSiparis[] = (p.data || [])
          .filter((x: any) => !mailli.has(x.customer_order_id))
          .map((x: any) => {
            const kgT = ["siyah_sac_kg", "hardox_kg", "mc700_strenx_kg", "aluminyum_kg", "crni_kg"].reduce((t, k) => t + Number(x[k] || 0), 0);
            return { ...x, id: "proje-" + x.id, mail_tarihi: x.proje_siparis_tarihi, musteri: x.musteri_adi, siparis: x.proje_adi, arac_adedi: x.urun_adeti, imalat_no: sipOf.get(x.customer_order_id)?.siparis_no || null, is_emri_no: sipOf.get(x.customer_order_id)?.is_emri_no || null, diger_kg: null, toplam_kg: kgT, notlar: x.tedarikci ? "Tedarikçi: " + x.tedarikci : null, kaynak: "Proje siparişi" as const };
          })
          .filter((x: SacSiparis) => Number(x.toplam_kg) > 0);
        setSiparisler(yeniUstte([...a.map((x: SacSiparis) => ({ ...x, kaynak: "Mail" as const })), ...projeden], (x) => x.mail_tarihi, (x) => x.imalat_no));
        setEkler(b);
      } catch (e: any) {
        setHata(e?.message || String(e));
      }
      setYukleniyor(false);
    })();
  }, [surum]);

  const q = arama.trim().toLowerCase();
  const siparisSuz = useMemo(
    () => siparisler.filter((s) => !q || [s.musteri, s.siparis, s.imalat_no, s.notlar, s.is_emri_no, s.mail_tarihi].join(" ").toLowerCase().includes(q)),
    [siparisler, q]
  );
  const ekSuz = useMemo(
    () => ekler.filter((s) => !q || [s.proje, s.parca, s.adet_metni, s.kalinlik_malzeme, s.mail_tarihi].join(" ").toLowerCase().includes(q)),
    [ekler, q]
  );

  const isSuz = siparisSuz.filter((s) => s.kullanim !== "genel"), genelSuz = siparisSuz.filter((s) => s.kullanim === "genel"), genelKg = genelSuz.reduce((t, s) => t + (Number(s.toplam_kg) || 0), 0);
  const malzemeToplam = useMemo(
    () => MALZEMELER.map((m) => ({ name: m.ad, value: Math.round(siparisSuz.reduce((t, s) => t + (Number(s[m.key]) || 0), 0)), color: m.renk })).filter((x) => x.value > 0),
    [siparisSuz]
  );
  const toplamKg = siparisSuz.reduce((t, s) => t + (Number(s.toplam_kg) || 0), 0);
  const musteriToplam = useMemo(() => {
    const m = new Map<string, number>();
    siparisSuz.forEach((s) => m.set(s.musteri || "Belirtilmemiş", (m.get(s.musteri || "Belirtilmemiş") || 0) + (Number(s.toplam_kg) || 0)));
    return [...m.entries()].map(([name, value]) => ({ name, value: Math.round(value) })).sort((a, b) => b.value - a.value).slice(0, 12);
  }, [siparisSuz]);
  const bagliSayi = isSuz.filter((s) => s.is_emri_no).length;

  function excel() {
    void exportXlsx(
      [
        {
          name: "Sac Siparişleri",
          rows: isSuz.map((s) => ({
            Kaynak: s.kaynak || "",
            "Mail tarihi": s.mail_tarihi || "",
            Müşteri: s.musteri || "",
            Sipariş: s.siparis || "",
            "Araç adedi": s.arac_adedi ?? "",
            "İmalat no": s.imalat_no || "",
            "İş emri": s.is_emri_no || "",
            "Siyah sac kg": s.siyah_sac_kg ?? "",
            "MC700 kg": s.mc700_strenx_kg ?? "",
            "Hardox/NM450 kg": s.hardox_kg ?? "",
            "Paslanmaz kg": s.crni_kg ?? "",
            "Alüminyum kg": s.aluminyum_kg ?? "",
            "Diğer kg": s.diger_kg ?? "",
            "Toplam kg": s.toplam_kg ?? "",
            "Ürünü belirli olmayan kg": s.urun_belirsiz_kg ?? "",
            Not: s.notlar || "",
          })),
        },
        {
          name: "Genel Kullanım",
          rows: genelSuz.map((s) => ({ "Mail tarihi": s.mail_tarihi || "", "Ne için": s.siparis || "", ...Object.fromEntries(MALZEMELER.map((m) => [m.ad + " kg", s[m.key] ?? ""])), "Toplam kg": s.toplam_kg ?? "", Not: s.notlar || "" })),
        },
        {
          name: "Malzeme Toplamı",
          rows: malzemeToplam.map((m) => ({ Malzeme: m.name, "Toplam KG": m.value })),
          grafikler: [{ tur: "pasta", baslik: "Malzemeye göre sac siparişi (kg)", kategori: "Malzeme", deger: "Toplam KG" }],
        },
        {
          name: "Müşteri Toplamı",
          rows: musteriToplam.map((m) => ({ Müşteri: m.name, "Toplam KG": m.value })),
          grafikler: [{ tur: "cubuk", baslik: "Müşteriye göre sac siparişi (kg)", kategori: "Müşteri", deger: "Toplam KG" }],
        },
        {
          name: "Ek Kesimler",
          rows: ekSuz.map((e) => ({ "Mail tarihi": e.mail_tarihi || "", Proje: e.proje || "", Parça: e.parca || "", Adet: e.adet_metni || "", "Kalınlık / malzeme": e.kalinlik_malzeme || "" })),
        },
      ],
      "sac_siparisleri"
    );
  }

  const sekmeDugme = (k: "siparis" | "genel" | "ek", ad: string, n: number) => (
    <button
      type="button"
      onClick={() => setSekme(k)}
      className={`px-4 py-2 rounded-xl text-sm font-semibold border ${sekme === k ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50"}`}
    >
      {ad} ({n})
    </button>
  );

  const duzenleDugme = (s: SacSiparis) => <button type="button" data-yaz="veri_yaz" onClick={() => setDuzenle(s)} className="border border-slate-300 rounded-md px-2 py-0.5 font-semibold">Düzenle</button>;

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 p-6 overflow-x-hidden">
        <div className="max-w-7xl mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Sac Siparişleri</h1>
            <p className="text-slate-500">
              Sac kesim ve büküm sipariş mailleri, malzeme kırılımı ve ağırlıksız ek kesimler. Kilolar sac maili Excel&apos;inden, mail kaydı yoksa proje siparişinden gelir.
            </p>
          </div>

          {hata && <div className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-4 text-sm">Veriler okunamadı: {hata}</div>}

          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {[
              ["Sac siparişi", String(isSuz.length), `${isSuz.filter((s) => s.kaynak === "Mail").length} mail, ${isSuz.filter((s) => s.kaynak !== "Mail").length} proje siparişi`],
              ["Toplam sac", `${Math.round(toplamKg).toLocaleString("tr-TR")} kg`, "siparişler ve genel kullanım"],
              ["Genel kullanım", `${kg(Math.round(genelKg * 100) / 100)} kg`, `${genelSuz.length} atölye siparişi`],
              ["İş emrine bağlı", `${bagliSayi} / ${isSuz.length}`, "imalat numarasıyla eşleşen"],
              ["Ek kesim", String(ekSuz.length), "ağırlıksız parça satırı"],
            ].map(([t, b, s]) => (
              <div key={t} className="rounded-2xl bg-white border border-slate-200 p-4">
                <p className="text-sm text-slate-500">{t}</p>
                <p className="text-2xl font-bold text-slate-900">{b}</p>
                <p className="text-xs text-slate-500 mt-1">{s}</p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <h2 className="font-bold text-slate-900 mb-2">Malzemeye göre (kg)</h2>
              <HalkaGrafik veri={malzemeToplam} birim="kg" aciklama />
            </div>
            <div className="rounded-2xl bg-white border border-slate-200 p-4">
              <h2 className="font-bold text-slate-900 mb-2">Müşteriye göre (kg)</h2>
              <YatayCubuk veri={musteriToplam} birim="kg" />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sekmeDugme("siparis", "Sac siparişleri", isSuz.length)}
            {sekmeDugme("genel", "Genel kullanım", genelSuz.length)}
            {sekmeDugme("ek", "Ek kesimler", ekSuz.length)}
            <input
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder="Ara: müşteri, imalat no, parça…"
              className="border border-slate-300 rounded-xl px-4 py-2 text-slate-900 bg-white min-w-[16rem]"
            />
            <button type="button" data-yaz="disa_aktar" onClick={excel} className="ml-auto bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl px-4 py-2 text-sm font-semibold">
              Excel indir
            </button>
          </div>

          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            {yukleniyor ? (
              <p className="p-6 text-slate-500">Yükleniyor…</p>
            ) : sekme === "siparis" ? (
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    {["Kaynak", "Tarih", "Müşteri", "Sipariş", "Araç", "İmalat no", "İş emri", "Siyah sac", "MC700", "Hardox", "Paslanmaz", "Alüminyum", "Diğer", "Toplam kg", "Ürünü belirli olmayan kg", "Not", "İşlem"].map((h) => (
                      <th key={h} className="px-2 py-1.5 text-left whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {isSuz.map((s) => (
                    <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-2 py-1.5 whitespace-nowrap">{s.kaynak}</td>
                      <td className="px-2 py-1.5 whitespace-nowrap">{s.mail_tarihi || "-"}</td>
                      <td className="px-2 py-1.5">{s.musteri || "-"}</td>
                      <td className="px-2 py-1.5 min-w-[14rem]">{s.siparis || "-"}</td>
                      <td className="px-2 py-1.5">{s.arac_adedi ?? "-"}</td>
                      <td className="px-2 py-1.5 whitespace-nowrap">{s.imalat_no || "-"}</td>
                      <td className="px-2 py-1.5 whitespace-nowrap">{s.is_emri_no || "-"}</td>
                      <td className="px-2 py-1.5 text-right">{kg(s.siyah_sac_kg)}</td>
                      <td className="px-2 py-1.5 text-right">{kg(s.mc700_strenx_kg)}</td>
                      <td className="px-2 py-1.5 text-right">{kg(s.hardox_kg)}</td>
                      <td className="px-2 py-1.5 text-right">{kg(s.crni_kg)}</td>
                      <td className="px-2 py-1.5 text-right">{kg(s.aluminyum_kg)}</td>
                      <td className="px-2 py-1.5 text-right">{kg(s.diger_kg)}</td>
                      <td className="px-2 py-1.5 text-right font-semibold">{kg(s.toplam_kg)}</td>
                      <td className="px-2 py-1.5 text-right text-slate-600">{s.urun_belirsiz_kg ? kg(s.urun_belirsiz_kg) : ""}</td>
                      <td className="px-2 py-1.5 min-w-[14rem] text-slate-600">{s.notlar || ""}</td>
                      <td className="px-2 py-1.5">{s.kaynak === "Mail" && duzenleDugme(s)}</td>
                    </tr>
                  ))}
                  {isSuz.length === 0 && (
                    <tr>
                      <td colSpan={17} className="px-3 py-8 text-center text-slate-500">
                        Kayıt yok. Sac sipariş mailini Veri Girişi &gt; Mailden Al&apos;a bırakın.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            ) : sekme === "genel" ? (
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>{["Tarih", "Ne için", ...MALZEMELER.map((m) => m.ad), "Toplam kg", "Not", "İşlem"].map((h) => <th key={h} className="px-2 py-1.5 text-left whitespace-nowrap">{h}</th>)}</tr>
                </thead>
                <tbody>
                  {genelSuz.map((s) => (
                    <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-2 py-1.5 whitespace-nowrap">{s.mail_tarihi || "-"}</td>
                      <td className="px-2 py-1.5 min-w-[14rem] font-semibold">{s.siparis || "-"}</td>
                      {MALZEMELER.map((m) => <td key={m.key} className="px-2 py-1.5 text-right">{kg(s[m.key])}</td>)}
                      <td className="px-2 py-1.5 text-right font-semibold">{kg(s.toplam_kg)}</td>
                      <td className="px-2 py-1.5 min-w-[14rem] text-slate-600">{s.notlar || ""}</td>
                      <td className="px-2 py-1.5">{duzenleDugme(s)}</td>
                    </tr>
                  ))}
                  {!genelSuz.length && <tr><td colSpan={11} className="px-3 py-8 text-center text-slate-600">Kayıt yok. İş emri olmayan sac siparişi mailini Veri Girişi &gt; Mailden Al&apos;a bırakın.</td></tr>}
                </tbody>
              </table>
            ) : (
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-700">
                  <tr>
                    {["Mail tarihi", "Proje", "Parça", "Adet", "Kalınlık / malzeme"].map((h) => (
                      <th key={h} className="px-2 py-1.5 text-left whitespace-nowrap">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {ekSuz.map((e) => (
                    <tr key={e.id} className="border-t border-slate-100 hover:bg-slate-50">
                      <td className="px-2 py-1.5 whitespace-nowrap">{e.mail_tarihi || "-"}</td>
                      <td className="px-2 py-1.5">{e.proje || "-"}</td>
                      <td className="px-2 py-1.5">{e.parca || "-"}</td>
                      <td className="px-2 py-1.5">{e.adet_metni || "-"}</td>
                      <td className="px-2 py-1.5">{e.kalinlik_malzeme || "-"}</td>
                    </tr>
                  ))}
                  {ekSuz.length === 0 && (
                    <tr>
                      <td colSpan={5} className="px-3 py-8 text-center text-slate-500">
                        Kayıt yok.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
        {duzenle && <SacDuzenle kayit={duzenle} kapat={(degisti) => { setDuzenle(null); if (degisti) setSurum((v) => v + 1); }} />}
      </section>
    </main>
  );
}
