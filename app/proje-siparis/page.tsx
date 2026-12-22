"use client";

import Sidebar from "@/components/Sidebar";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

const VARSAYILAN_URUNLER = [
  "Platform",
  "Konteyner Taşıyıcı",
  "Şase",
  "Römork",
  "Damper Treyler",
  "Lowbed Treyler",
  "Silobas Treyler",
  "Araç Üstü Kasa",
  "Yedek Parça",
  "Özel Proje",
];

export default function ProjeSiparisPage() {
  // Ürün tipleri Ayarlar'daki listeden (product_types) okunur; okunamazsa varsayılan liste kullanılır.
  const [urunTipleri, setUrunTipleri] = useState<string[]>(VARSAYILAN_URUNLER);
  useEffect(() => {
    supabase
      .from("product_types")
      .select("name")
      .eq("active", true)
      .order("name", { ascending: true })
      .then(({ data, error }) => {
        if (!error && data && data.length) setUrunTipleri(data.map((x: { name: string }) => x.name));
      });
  }, []);
  // Müşteriler Ayarlar'daki Müşteri Listesi'nden (customer_list) seçilir.
  const [musteriler, setMusteriler] = useState<string[]>([]);
  const [musteriHata, setMusteriHata] = useState("");
  useEffect(() => {
    supabase
      .from("customer_list")
      .select("name")
      .eq("active", true)
      .order("name", { ascending: true })
      .then(({ data, error }) => {
        if (error) setMusteriHata(error.message);
        else setMusteriler((data || []).map((x: { name: string }) => x.name));
      });
  }, []);
  const [form, setForm] = useState({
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
    tamamlanma_yuzdesi: "",
  });

  function handleChange(e: any) {
    setForm({
      ...form,
      [e.target.name]: e.target.value,
    });
  }

  const toplamKg =
    Number(form.siyah_sac_kg || 0) +
    Number(form.hardox_kg || 0) +
    Number(form.mc700_strenx_kg || 0) +
    Number(form.aluminyum_kg || 0) +
    Number(form.crni_kg || 0) +
    Number(form.talasli_imalat_kg || 0);

  async function kaydet() {
    const { error } = await supabase.from("project_orders").insert([
      {
        proje_siparis_tarihi: form.proje_siparis_tarihi,
        termin_tarihi: form.termin_tarihi,
        proje_adi: form.proje_adi,
        urun_tipi: form.urun_tipi,
        urun_adeti: Number(form.urun_adeti || 0),
        siyah_sac_kg: Number(form.siyah_sac_kg || 0),
        hardox_kg: Number(form.hardox_kg || 0),
        mc700_strenx_kg: Number(form.mc700_strenx_kg || 0),
        aluminyum_kg: Number(form.aluminyum_kg || 0),
        crni_kg: Number(form.crni_kg || 0),
        talasli_imalat_kg: Number(form.talasli_imalat_kg || 0),
        musteri_adi: form.musteri_adi,
        tamamlanma_yuzdesi: Number(form.tamamlanma_yuzdesi || 0),
      },
    ]);

    if (error) {
      alert("Kayıt sırasında hata oluştu: " + error.message);
      return;
    }

    alert("Proje siparişi kaydedildi.");

    setForm({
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
      tamamlanma_yuzdesi: "",
    });
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 bg-slate-100 p-4 md:p-8 overflow-x-auto">
        <div className="max-w-5xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-slate-900">
          <h1 className="text-3xl font-bold text-slate-900">
            Proje Sipariş Girişi
          </h1>

          <p className="text-slate-600 mt-2">
            Proje sipariş bilgilerini ve malzeme ağırlıklarını girin.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-8">
            <Input label="Proje Sipariş Tarihi" name="proje_siparis_tarihi" type="date" value={form.proje_siparis_tarihi} onChange={handleChange} />
            <Input label="Termin Tarihi" name="termin_tarihi" type="date" value={form.termin_tarihi} onChange={handleChange} />
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Müşteri Adı
              </label>
              <select
                name="musteri_adi"
                value={form.musteri_adi}
                onChange={handleChange}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3"
              >
                <option value="">Müşteri seçiniz</option>
                {musteriler.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                {musteriHata
                  ? "Müşteri listesi alınamadı: " + musteriHata
                  : "Listede yoksa önce Ayarlar > Müşteri Listesi'nden ekleyin."}
              </p>
            </div>

            <Input label="Proje Adı" name="proje_adi" value={form.proje_adi} onChange={handleChange} />

            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Ürün Tipi
              </label>
              <select
                name="urun_tipi"
                value={form.urun_tipi}
                onChange={handleChange}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3"
              >
                <option value="">Seçiniz</option>
                {urunTipleri.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
              <p className="mt-1 text-xs text-slate-500">
                Listede yoksa önce Ayarlar &gt; Ürün Tipleri'nden ekleyin.
              </p>
            </div>

            <Input label="Ürün Adeti" name="urun_adeti" type="number" value={form.urun_adeti} onChange={handleChange} />
            <Input label="Siyah Sac KG" name="siyah_sac_kg" type="number" value={form.siyah_sac_kg} onChange={handleChange} />
            <Input label="Hardox KG" name="hardox_kg" type="number" value={form.hardox_kg} onChange={handleChange} />
            <Input label="MC700 - Strenx KG" name="mc700_strenx_kg" type="number" value={form.mc700_strenx_kg} onChange={handleChange} />
            <Input label="Alüminyum KG" name="aluminyum_kg" type="number" value={form.aluminyum_kg} onChange={handleChange} />
            <Input label="CrNi KG" name="crni_kg" type="number" value={form.crni_kg} onChange={handleChange} />
            <Input label="Talaşlı İmalat KG" name="talasli_imalat_kg" type="number" value={form.talasli_imalat_kg} onChange={handleChange} />
            <Input label="Tamamlanma %" name="tamamlanma_yuzdesi" type="number" value={form.tamamlanma_yuzdesi} onChange={handleChange} />
          </div>

          <div className="mt-8 bg-slate-100 border border-slate-200 rounded-2xl p-6">
            <p className="text-slate-600 font-semibold">
              Genel Toplam Malzeme Ağırlığı
            </p>

            <p className="text-3xl font-bold text-slate-900 mt-2">
              {toplamKg.toLocaleString("tr-TR")} KG
            </p>
          </div>

          <button
            onClick={kaydet}
            className="mt-8 bg-blue-600 hover:bg-blue-700 text-white px-8 py-3 rounded-xl font-semibold"
          >
            Kaydet
          </button>
        </div>
      </section>
    </main>
  );
}

function Input({
  label,
  name,
  value,
  onChange,
  type = "text",
}: {
  label: string;
  name: string;
  value: string;
  onChange: any;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-sm font-semibold text-slate-700 mb-1">
        {label}
      </label>

      <input
        name={name}
        type={type}
        value={value}
        onChange={onChange}
        className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3"
      />
    </div>
  );
}