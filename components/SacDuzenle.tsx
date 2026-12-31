"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { KG_ADI, KG_ALAN, elleSayi } from "@/lib/mail-ayristir";

const kutu = "mt-1 w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-sm font-normal";

/** Sac siparişini düzeltir veya siler. Bağlı siparişteki kilolara dokunmaz. */
export default function SacDuzenle({ kayit, kapat }: { kayit: any; kapat: (degisti: boolean) => void }) {
  const [f, setF] = useState<Record<string, string>>(() => Object.fromEntries(["mail_tarihi", "musteri", "siparis", "arac_adedi", "imalat_no", "notlar", ...KG_ALAN].map((k) => [k, kayit[k] === null || kayit[k] === undefined ? "" : typeof kayit[k] === "number" ? String(kayit[k]).replace(".", ",") : String(kayit[k])])));
  const [genel, setGenel] = useState(kayit.kullanim === "genel");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);
  const alan = (k: string, ad: string, tur = "text") => <label className="block text-xs font-semibold text-slate-700">{ad}<input type={tur} className={kutu} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} /></label>;
  const kilo = KG_ALAN.map((k) => [k, f[k].trim() ? elleSayi(f[k]) : null] as const), toplam = Math.round(kilo.reduce((t, [, n]) => t + (n || 0), 0) * 100) / 100;

  async function kaydet() {
    if (!f.siparis.trim()) return setHata(genel ? "Ne için olduğunu yazın." : "Sipariş açıklamasını yazın.");
    if (!toplam && Number(kayit.toplam_kg)) return setHata("Kilo yazın.");
    if (kilo.some(([k, n]) => f[k].trim() && !n && !/^0+([.,]0*)?$/.test(f[k].trim()))) return setHata("Kilolar sayı olmalı.");
    setMesgul(true);
    const { error } = await supabase.from("sac_siparisleri").update({ mail_tarihi: f.mail_tarihi || null, musteri: f.musteri.trim() || null, siparis: f.siparis.trim(), arac_adedi: Number(f.arac_adedi) || null, imalat_no: f.imalat_no.trim() || null, notlar: f.notlar.trim() || null, ...Object.fromEntries(kilo), toplam_kg: toplam || null, ...(kayit.customer_order_id ? {} : { kullanim: genel ? "genel" : null }) }).eq("id", kayit.id);
    setMesgul(false);
    if (error) return setHata("Kaydedilemedi: " + error.message);
    kapat(true);
  }
  async function sil() {
    if (!confirm(`"${kayit.siparis || "Bu kayıt"}" sac siparişi silinsin mi? Bu işlem geri alınamaz.${kayit.customer_order_id ? "\n\nBağlı siparişe yazılmış kilolar ve araçlar değişmez." : ""}`)) return;
    setMesgul(true);
    const { error } = await supabase.from("sac_siparisleri").delete().eq("id", kayit.id);
    setMesgul(false);
    if (error) return setHata("Silinemedi: " + error.message);
    kapat(true);
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Sac siparişini düzenle" className="fixed inset-0 z-50 bg-black/50 p-4 overflow-y-auto" onKeyDown={(e) => { if (e.key === "Escape") kapat(false); }}>
      <div className="mx-auto max-w-2xl bg-white text-slate-900 rounded-2xl p-5 space-y-4">
        <h2 className="text-lg font-bold">Sac siparişini düzenle</h2>
        {!kayit.customer_order_id && <label className="flex gap-2 items-center text-sm"><input type="checkbox" checked={genel} onChange={(e) => setGenel(e.target.checked)} />Genel kullanım (kendi atölyemiz, siparişi yok)</label>}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {alan("siparis", genel ? "Ne için" : "Sipariş")}{alan("mail_tarihi", "Mail tarihi", "date")}
          {alan("musteri", "Müşteri")}{alan("notlar", "Not")}
          {!genel && alan("arac_adedi", "Araç adedi", "number")}{!genel && alan("imalat_no", "İmalat no")}
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">{KG_ALAN.map((k) => <div key={k}>{alan(k, KG_ADI[k] + " (kg)")}</div>)}</div>
        <p className="text-sm font-semibold">Toplam: {toplam.toLocaleString("tr-TR")} kg</p>
        {kayit.customer_order_id && <p className="text-sm text-slate-600">Bu değişiklik bağlı müşteri siparişindeki kiloyu değiştirmez, onu Müşteri Siparişleri&apos;nden düzeltin.</p>}
        {hata && <p role="alert" className="rounded-lg bg-red-50 border border-red-200 text-red-900 px-3 py-2 text-sm">{hata}</p>}
        <div className="flex gap-2">
          <button type="button" disabled={mesgul} onClick={() => void kaydet()} className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">Kaydet</button>
          <button type="button" onClick={() => kapat(false)} className="border border-slate-300 rounded-lg px-4 py-2 text-sm font-semibold">Vazgeç</button>
          <button type="button" disabled={mesgul} onClick={() => void sil()} className="ml-auto bg-red-700 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">Sil</button>
        </div>
      </div>
    </div>
  );
}
