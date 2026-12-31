"use client";

import Sidebar from "@/components/Sidebar";
import KisiSecici from "@/components/KisiSecici";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { birimleriSenkronla } from "@/lib/uretime-al";
import { projeGun } from "@/lib/proje-siparis";
import { tarihMetni } from "@/lib/takvim";

const BOS = {
  customer_order_id: "",
  proje_siparis_tarihi: "",
  termin_tarihi: "",
  proje_adi: "",
  urun_tipi: "",
  urun_adeti: "",
  siyah_sac_kg: "",
  hardox_kg: "",
  mc700_strenx_kg: "",
  aluminyum_kg: "",
  crni_kg: "",
  talasli_imalat_kg: "",
  musteri_adi: "",
  proje_sorumlusu: "",
  proje_baslama_tarihi: "",
  proje_bitis_tarihi: "",
  tedarikci: "",
  satin_alma_yapildi: false,
};
const KG = [
  ["siyah_sac_kg", "Siyah Sac KG"],
  ["hardox_kg", "Hardox KG"],
  ["mc700_strenx_kg", "MC700 - Strenx KG"],
  ["aluminyum_kg", "Alüminyum KG"],
  ["crni_kg", "CrNi KG"],
] as const;
const say = (v: unknown) => Number(String(v ?? "").replace(",", ".")) || 0;

export default function ProjeSiparisPage() {
  const [siparisler, setSiparisler] = useState<any[]>([]);
  const [projeli, setProjeli] = useState<Set<string>>(new Set());
  const [tedarikciler, setTedarikciler] = useState<string[]>([]);
  const [hepsi, setHepsi] = useState(false);
  const [hata, setHata] = useState("");
  const [kaydediyor, setKaydediyor] = useState(false);
  const [form, setForm] = useState({ ...BOS, proje_siparis_tarihi: tarihMetni(new Date()) });

  async function yukle() {
    const [o, p, u, t] = await Promise.all([
      supabase.from("customer_orders").select("*").order("siparis_tarihi", { ascending: false, nullsFirst: false }).order("siparis_no", { ascending: false }),
      supabase.from("project_orders").select("customer_order_id"),
      supabase.from("production_tracking").select("customer_order_id"),
      supabase.from("tedarikciler").select("name").eq("active", true).order("name", { ascending: true }),
    ]);
    setHata([o.error?.message, p.error?.message, u.error?.message, t.error?.message].filter(Boolean).join(" | "));
    const l = o.data || [];
    setSiparisler(l);
    setProjeli(new Set([...(p.data || []), ...(u.data || [])].map((x: any) => String(x.customer_order_id || ""))));
    setTedarikciler((t.data || []).map((x: any) => x.name));
    const istenen = sessionStorage.getItem("erp-proje-siparis"); // Sipariş Akışı > "Proje gir"
    sessionStorage.removeItem("erp-proje-siparis");
    const s = istenen && l.find((x: any) => x.id === istenen);
    if (s) sec(s);
  }
  useEffect(() => {
    void yukle();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function sec(s: any) {
    const m = (v: unknown) => (v === null || v === undefined ? "" : String(v));
    setForm((f) => ({
      ...f,
      customer_order_id: s.id,
      musteri_adi: s.musteri || "",
      proje_adi: s.proje_adi || s.siparis_no || "",
      urun_tipi: s.urun_tipi || "",
      urun_adeti: m(s.adet),
      termin_tarihi: s.tedarik_termin_tarihi || s.termin_tarihi || "",
      siyah_sac_kg: m(s.siyah_sac_kg),
      hardox_kg: m(s.hardox_kg),
      mc700_strenx_kg: m(s.mc700_strenx_kg),
      aluminyum_kg: m(s.aluminyum_kg),
      crni_kg: m(s.crni_kg),
      talasli_imalat_kg: m(s.talasli_imalat_kg),
    }));
  }

  const secenekler = useMemo(() => siparisler.filter((s) => hepsi || !projeli.has(s.id) || s.id === form.customer_order_id), [siparisler, projeli, hepsi, form.customer_order_id]);
  const siparis = siparisler.find((s) => s.id === form.customer_order_id);
  const degis = (e: any) => setForm({ ...form, [e.target.name]: e.target.type === "checkbox" ? e.target.checked : e.target.value });
  const toplamKg = KG.reduce((t, [k]) => t + say(form[k]), 0) + say(form.talasli_imalat_kg);
  const sure = projeGun(form.proje_baslama_tarihi, form.proje_bitis_tarihi);

  async function kaydet() {
    if (!siparis) return alert("Önce müşteri siparişini seçiniz.");
    if (!form.proje_siparis_tarihi) return alert("Proje sipariş tarihi zorunludur.");
    if (!form.proje_adi.trim()) return alert("Proje adı zorunludur.");
    if (!form.proje_sorumlusu) return alert("Projeyi yapan kişiyi seçiniz.");
    if (form.proje_baslama_tarihi && form.proje_bitis_tarihi && form.proje_bitis_tarihi < form.proje_baslama_tarihi) return alert("Proje bitiş tarihi başlangıçtan önce olamaz.");
    if (projeli.has(siparis.id) && !confirm("Bu siparişin zaten proje siparişi ya da üretim kaydı var. Yine de yeni bir proje siparişi eklensin mi?")) return;

    setKaydediyor(true);
    try {
      const { error } = await supabase.from("project_orders").insert([
        {
          customer_order_id: siparis.id,
          proje_siparis_tarihi: form.proje_siparis_tarihi,
          termin_tarihi: form.termin_tarihi || null,
          proje_adi: form.proje_adi.trim(),
          urun_tipi: form.urun_tipi,
          urun_adeti: say(form.urun_adeti),
          ...Object.fromEntries(KG.map(([k]) => [k, say(form[k])])),
          talasli_imalat_kg: say(form.talasli_imalat_kg),
          musteri_adi: form.musteri_adi,
          tamamlanma_yuzdesi: 0,
          proje_sorumlusu: form.proje_sorumlusu,
          proje_baslama_tarihi: form.proje_baslama_tarihi || null,
          proje_bitis_tarihi: form.proje_bitis_tarihi || null,
          tedarikci: form.tedarikci || null,
          satin_alma_yapildi: form.satin_alma_yapildi,
          satin_alma_tarihi: form.satin_alma_yapildi ? tarihMetni(new Date()) : null,
        },
      ]);
      if (error) return alert("Kayıt sırasında hata oluştu: " + error.message);

      const notlar: string[] = ["Proje siparişi kaydedildi."];
      // Kilolar tek yerde dursun: Dashboard müşteri siparişinden okur, buradaki değer oraya da yazılır.
      const fark = KG.some(([k]) => Math.abs(say(form[k]) - say(siparis[k])) > 0.005);
      const eskiVar = KG.some(([k]) => say(siparis[k]) > 0);
      if (fark && (!eskiVar || confirm("Girdiğiniz malzeme kiloları müşteri siparişindekinden farklı. Müşteri siparişi de bu kilolarla güncellensin mi?"))) {
        const ana = KG.reduce((t, [k]) => t + say(form[k]), 0) + say(siparis.diger_kg);
        const { error: e } = await supabase
          .from("customer_orders")
          .update({ ...Object.fromEntries(KG.map(([k]) => [k, say(form[k]) || null])), toplam_kg: Math.round(ana * 100) / 100 || null })
          .eq("id", siparis.id);
        notlar.push(e ? "Müşteri siparişinin kiloları güncellenemedi: " + e.message : "Müşteri siparişinin kiloları da güncellendi.");
      }
      const e2 = await birimleriSenkronla({ id: siparis.id, adet: Number(siparis.adet) || 0, siparis_no: siparis.siparis_no });
      notlar.push(e2 ? "Üretim kayıtları oluşturulamadı: " + e2 : `Sipariş üretime düştü (${siparis.adet} adet, Beklemede).`);
      alert(notlar.join("\n"));
      setForm({ ...BOS, proje_siparis_tarihi: tarihMetni(new Date()) });
      await yukle();
    } finally {
      setKaydediyor(false);
    }
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 bg-slate-100 p-3 md:p-5 overflow-x-auto">
        <div className="max-w-6xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-5 text-slate-900">
          <h1 className="text-2xl font-bold">Proje Sipariş Girişi</h1>
          <p className="text-slate-600 text-sm mt-1">Müşteri siparişini seçin, bilgiler kendiliğinden gelir. Kaydedince sipariş üretime düşer.</p>
          {hata && <p className="mt-3 rounded-xl border border-red-200 bg-red-50 text-red-900 p-3 text-sm">Veri okunamadı: {hata}</p>}

          <div className="mt-4">
            <label className="block text-sm font-semibold text-slate-700 mb-1" htmlFor="ps-siparis">Müşteri siparişi</label>
            <select id="ps-siparis" value={form.customer_order_id} onChange={(e) => { const s = siparisler.find((x) => x.id === e.target.value); if (s) sec(s); else setForm({ ...form, customer_order_id: "" }); }} className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2">
              <option value="">Sipariş seçiniz ({secenekler.length})</option>
              {secenekler.map((s) => (
                <option key={s.id} value={s.id}>{[s.siparis_no, s.is_emri_no !== s.siparis_no && s.is_emri_no, s.musteri, s.proje_adi, `${s.adet} adet`].filter(Boolean).join(" · ")}</option>
              ))}
            </select>
            <label className="mt-1 inline-flex items-center gap-2 text-xs text-slate-600">
              <input type="checkbox" checked={hepsi} onChange={(e) => setHepsi(e.target.checked)} /> Projesi veya üretimi olan siparişleri de göster
            </label>
          </div>

          <fieldset className="mt-4 border border-slate-200 rounded-xl p-3">
            <legend className="px-1 text-sm font-bold">Proje bilgisi</legend>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <span className="block text-sm font-semibold text-slate-700 mb-1">Projeyi yapan kişi</span>
                <KisiSecici value={form.proje_sorumlusu} onChange={(v) => setForm((f) => ({ ...f, proje_sorumlusu: v }))} />
              </div>
              <Girdi ad="proje_baslama_tarihi" baslik="Projeye başlama" tur="date" deger={form.proje_baslama_tarihi} degis={degis} />
              <Girdi ad="proje_bitis_tarihi" baslik="Proje bitişi" tur="date" deger={form.proje_bitis_tarihi} degis={degis} />
              <div>
                <span className="block text-sm font-semibold text-slate-700 mb-1">Proje süresi</span>
                <p className="px-1 py-2 font-bold">{sure === null ? "-" : `${sure} gün${form.proje_bitis_tarihi ? "" : " (sürüyor)"}`}</p>
              </div>
            </div>
          </fieldset>

          <fieldset className="mt-4 border border-slate-200 rounded-xl p-3">
            <legend className="px-1 text-sm font-bold">Tedarikçiye verilen sipariş ve satın alma</legend>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <Girdi ad="proje_siparis_tarihi" baslik="Proje sipariş tarihi" tur="date" deger={form.proje_siparis_tarihi} degis={degis} />
              <Girdi ad="termin_tarihi" baslik="Tedarikçi termini" tur="date" deger={form.termin_tarihi} degis={degis} />
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1" htmlFor="ps-ted">Tedarikçi</label>
                <select id="ps-ted" name="tedarikci" value={form.tedarikci} onChange={degis} className="w-full bg-white border border-slate-300 rounded-xl px-3 py-2">
                  <option value="">{tedarikciler.length ? "Seçiniz" : "Ayarlar > Tedarikçiler'den ekleyin"}</option>
                  {tedarikciler.map((t) => <option key={t}>{t}</option>)}
                </select>
              </div>
              <label className="inline-flex items-center gap-2 font-semibold py-2">
                <input type="checkbox" name="satin_alma_yapildi" checked={form.satin_alma_yapildi} onChange={degis} className="h-5 w-5" /> Satın almaları yapıldı
              </label>
            </div>
          </fieldset>

          <fieldset className="mt-4 border border-slate-200 rounded-xl p-3">
            <legend className="px-1 text-sm font-bold">Ürün ve malzeme</legend>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Girdi ad="musteri_adi" baslik="Müşteri" deger={form.musteri_adi} kilit />
              <Girdi ad="proje_adi" baslik="Proje adı" deger={form.proje_adi} degis={degis} />
              <Girdi ad="urun_tipi" baslik="Ürün tipi" deger={form.urun_tipi} kilit />
              <Girdi ad="urun_adeti" baslik="Adet" deger={form.urun_adeti} kilit />
              {KG.map(([k, b]) => <Girdi key={k} ad={k} baslik={b} tur="number" deger={form[k]} degis={degis} />)}
              <Girdi ad="talasli_imalat_kg" baslik="Talaşlı İmalat KG" tur="number" deger={form.talasli_imalat_kg} degis={degis} />
              <div className="col-span-2 self-end py-2">Toplam malzeme: <b className="text-lg">{toplamKg.toLocaleString("tr-TR")} kg</b></div>
            </div>
          </fieldset>

          <button data-yaz="veri_yaz" onClick={kaydet} disabled={kaydediyor} className="mt-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white px-5 py-2 rounded-xl font-semibold">
            {kaydediyor ? "Kaydediliyor..." : "Kaydet ve üretime düşür"}
          </button>
        </div>
      </section>
    </main>
  );
}

function Girdi({ ad, baslik, deger, degis, tur = "text", kilit }: { ad: string; baslik: string; deger: string; degis?: (e: any) => void; tur?: string; kilit?: boolean }) {
  return (
    <div>
      <label htmlFor={"ps-" + ad} className="block text-sm font-semibold text-slate-700 mb-1">{baslik}</label>
      <input id={"ps-" + ad} name={ad} type={tur} value={deger} onChange={degis} readOnly={kilit} min={tur === "number" ? 0 : undefined} step={tur === "number" ? "any" : undefined} className={`w-full border border-slate-300 rounded-xl px-3 py-2 ${kilit ? "bg-slate-100" : "bg-white"}`} />
    </div>
  );
}
