"use client";

import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { supabase } from "@/lib/supabase";
import { exportXlsx } from "@/lib/export";
import { uretimeAlindiMi, uretimeAl } from "@/lib/uretime-al";
import { projeGunMetni, type ProjeOzet } from "@/lib/proje-siparis";
import { tarihMetni } from "@/lib/takvim";

const ADIMLAR = ["Proje siparişi bekliyor", "Satın alma bekliyor", "Üretime alınmayı bekliyor", "Üretimde", "Tamamlandı", "İptal"] as const;
type Adim = (typeof ADIMLAR)[number];
const RENK: Record<Adim, string> = {
  "Proje siparişi bekliyor": "bg-amber-100 text-amber-900",
  "Satın alma bekliyor": "bg-orange-100 text-orange-900",
  "Üretime alınmayı bekliyor": "bg-indigo-100 text-indigo-900",
  "Üretimde": "bg-blue-100 text-blue-900",
  "Tamamlandı": "bg-emerald-100 text-emerald-900",
  "İptal": "bg-slate-200 text-slate-700",
};

type Satir = {
  id: string;
  o: any;
  projeler: ProjeOzet[];
  adet: number;
  kayit: number;
  alinan: number;
  biten: number;
  yuzde: number;
  adim: Adim;
};

export default function SiparisAkisiPage() {
  const [satirlar, setSatirlar] = useState<Satir[]>([]);
  const [suz, setSuz] = useState<Adim | "">("");
  const [ara, setAra] = useState("");
  const [hata, setHata] = useState("");
  const [yukleniyor, setYukleniyor] = useState(true);

  async function yukle() {
    const [o, p, u] = await Promise.all([
      supabase.from("customer_orders").select("*").order("siparis_tarihi", { ascending: false, nullsFirst: false }).order("siparis_no", { ascending: false }),
      supabase.from("project_orders").select("*"),
      supabase.from("production_tracking").select("customer_order_id, uretim_durumu, uretim_yuzdesi"),
    ]);
    setHata([o.error?.message, p.error?.message, u.error?.message].filter(Boolean).join(" | "));
    setSatirlar(
      (o.data || []).map((x: any) => {
        const projeler = (p.data || []).filter((k: any) => k.customer_order_id === x.id) as ProjeOzet[];
        const birim = (u.data || []).filter((k: any) => k.customer_order_id === x.id);
        const gecerli = birim.filter((k: any) => k.uretim_durumu !== "İptal");
        const alinan = gecerli.filter((k: any) => uretimeAlindiMi(k.uretim_durumu)).length;
        const biten = gecerli.filter((k: any) => ["Tamamlandı", "Sevk Edildi"].includes(k.uretim_durumu)).length;
        const adim: Adim =
          x.durum === "İptal" || (birim.length > 0 && !gecerli.length) ? "İptal"
          : gecerli.length > 0 && biten === gecerli.length ? "Tamamlandı"
          : alinan > 0 ? "Üretimde"
          : !projeler.length ? "Proje siparişi bekliyor"
          : projeler.some((k) => !k.satin_alma_yapildi) ? "Satın alma bekliyor"
          : "Üretime alınmayı bekliyor";
        const yuzde = gecerli.length ? Math.round(gecerli.reduce((t: number, k: any) => t + Number(k.uretim_yuzdesi || 0), 0) / gecerli.length) : 0;
        return { id: x.id, o: x, projeler, adet: Number(x.adet || 0), kayit: gecerli.length, alinan, biten, yuzde, adim };
      })
    );
    setYukleniyor(false);
  }
  useEffect(() => {
    void yukle();
  }, []);

  async function satinAlma(s: Satir) {
    const yapildi = s.projeler.every((p) => p.satin_alma_yapildi);
    for (const p of s.projeler) {
      const { error } = await supabase
        .from("project_orders")
        .update({ satin_alma_yapildi: !yapildi, satin_alma_tarihi: yapildi ? null : p.satin_alma_tarihi || tarihMetni(new Date()) })
        .eq("id", p.id);
      if (error) return alert("Satın alma işareti kaydedilemedi: " + error.message);
    }
    void yukle();
  }
  async function al(s: Satir) {
    alert((await uretimeAl(s.id)).mesaj);
    void yukle();
  }

  const q = ara.trim().toLocaleLowerCase("tr-TR");
  const liste = useMemo(
    () => satirlar.filter((s) => (!suz || s.adim === suz) && (!q || [s.o.siparis_no, s.o.is_emri_no, s.o.musteri, s.o.proje_adi, s.o.urun_tipi, ...s.projeler.map((p) => p.proje_sorumlusu)].join(" ").toLocaleLowerCase("tr-TR").includes(q))),
    [satirlar, suz, q]
  );
  const projeYazi = (s: Satir) => (s.projeler.length ? s.projeler.map((p) => p.proje_sorumlusu || "Kişi girilmemiş").join(", ") : s.alinan ? "Eski kayıt, projesi yok" : "-");

  return (
    <main className="min-h-screen bg-slate-100 flex text-slate-900">
      <Sidebar />
      <section className="flex-1 p-4 overflow-x-hidden space-y-3">
        <div>
          <h1 className="text-2xl font-bold">Sipariş Akışı</h1>
          <p className="text-slate-600 text-sm">Her siparişin hangi adımda olduğu: müşteri siparişi → proje siparişi → satın alma → üretim → sevk.</p>
        </div>
        {hata && <p className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-3 text-sm">Veri okunamadı: {hata}</p>}
        <div className="flex flex-wrap gap-1.5 items-center text-sm">
          {(["", ...ADIMLAR] as const).map((a) => (
            <button key={a || "tumu"} type="button" onClick={() => setSuz(a)} className={`rounded-md border px-2.5 py-1 ${suz === a ? "bg-slate-900 text-white border-slate-900" : "bg-white border-slate-300"}`}>
              {a || "Tümü"} ({a ? satirlar.filter((s) => s.adim === a).length : satirlar.length})
            </button>
          ))}
          <input value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Sipariş, müşteri, proje, kişi ara..." className="border border-slate-300 bg-white rounded-md px-3 py-1 min-w-[11rem]" />
          <button
            type="button"
            data-yaz="disa_aktar"
            onClick={() =>
              exportXlsx([{ name: "Sipariş Akışı", rows: liste.map((s) => ({ "Sipariş no": s.o.siparis_no, "İş emri": s.o.is_emri_no, Müşteri: s.o.musteri, Proje: s.o.proje_adi, Adet: s.adet, Termin: s.o.termin_tarihi, "Projeyi yapan": projeYazi(s), "Proje süresi": s.projeler.map(projeGunMetni).join(", "), "Satın alma": s.projeler.length ? (s.projeler.every((p) => p.satin_alma_yapildi) ? "Yapıldı" : "Bekliyor") : "", "Üretime alınan": s.alinan, Tamamlanan: s.biten, "İlerleme %": s.yuzde, "Sıradaki adım": s.adim })) }], "siparis-akisi")
            }
            className="ml-auto bg-emerald-600 text-white rounded-md px-3 py-1 font-semibold"
          >
            Excel indir
          </button>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl overflow-x-auto">
          <table data-tf-page="15" className="w-full text-sm min-w-[1100px]">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                {["Sipariş no", "İş emri", "Müşteri", "Proje", "Adet", "Termin", "Projeyi yapan", "Proje süresi", "Satın alma", "Üretim", "Durum", "İşlem"].map((h) => (
                  <th key={h} className="px-2 py-1.5 text-left whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {liste.map((s) => (
                <tr key={s.id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-2 py-1.5 font-semibold">{s.o.siparis_no}</td>
                  <td className="px-2 py-1.5">{s.o.is_emri_no || "-"}</td>
                  <td className="px-2 py-1.5">{s.o.musteri}</td>
                  <td className="px-2 py-1.5">{s.o.proje_adi || "-"}</td>
                  <td className="px-2 py-1.5">{s.adet}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">{s.o.termin_tarihi || "-"}</td>
                  <td className="px-2 py-1.5">{projeYazi(s)}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">{s.projeler.length ? s.projeler.map(projeGunMetni).join(", ") : "-"}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">{s.projeler.length ? (s.projeler.every((p) => p.satin_alma_yapildi) ? "✓ Yapıldı" : "Bekliyor") : "-"}</td>
                  <td className="px-2 py-1.5 whitespace-nowrap">{s.kayit ? `${s.biten}/${s.kayit} bitti · %${s.yuzde}` : "-"}</td>
                  <td className="px-2 py-1.5"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold whitespace-nowrap ${RENK[s.adim]}`}>{s.adim}</span></td>
                  <td className="px-2 py-1.5">
                    <div className="flex flex-wrap gap-1 whitespace-nowrap">
                      {s.adim === "Proje siparişi bekliyor" && (
                        <a data-yaz="veri_yaz" href="/veri-girisi#proje-siparisi" onClick={() => sessionStorage.setItem("erp-proje-siparis", s.id)} className="bg-amber-600 text-white rounded-md px-2 py-0.5 text-xs font-semibold">Proje gir</a>
                      )}
                      {s.projeler.length > 0 && s.adim !== "Tamamlandı" && s.adim !== "İptal" && (
                        <button data-yaz="veri_yaz" type="button" onClick={() => satinAlma(s)} className="border border-slate-300 rounded-md px-2 py-0.5 text-xs font-semibold">
                          {s.projeler.every((p) => p.satin_alma_yapildi) ? "Satın almayı geri al" : "Satın almaları yapıldı"}
                        </button>
                      )}
                      {s.projeler.length > 0 && s.kayit > s.alinan && (
                        <button data-yaz="veri_yaz" type="button" onClick={() => al(s)} className="bg-indigo-600 text-white rounded-md px-2 py-0.5 text-xs font-semibold">Üretime Al ({s.kayit - s.alinan})</button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
              {!liste.length && <tr><td colSpan={12} className="p-6 text-center text-slate-600">{yukleniyor ? "Yükleniyor..." : "Bu adımda sipariş yok."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
