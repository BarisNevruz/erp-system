"use client";

import Sidebar from "@/components/Sidebar";
import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { tarihMetni } from "@/lib/takvim";
import KisiSecici from "@/components/KisiSecici";
import { BIRIMLER as birimler, TOPLANTI_TURLERI, TOPLANTI_YERLERI } from "@/lib/listeler";


export default function MeetingPage() {
  const [toplantiNo, setToplantiNo] = useState("");
  const [toplantiTarihi, setToplantiTarihi] = useState(
    tarihMetni(new Date())
  );
  const [toplantiTuru, setToplantiTuru] = useState("Genel Toplantı");
  const [toplantiYeri, setToplantiYeri] = useState("");

  const [kararMaddesi, setKararMaddesi] = useState("");
  const [ilgiliKisiler, setIlgiliKisiler] = useState("");
  const [birim, setBirim] = useState("Üretim");
  const [oncelik, setOncelik] = useState("Normal");
  const [terminTarihi, setTerminTarihi] = useState("");
  const [durum, setDurum] = useState("Bekliyor");
  const [yoneticiNotu, setYoneticiNotu] = useState("");
  // Alıcılar Ayarlar'daki Mail Ayarları ve Mail Grupları listelerinden seçilir.
  const [mailKisileri, setMailKisileri] = useState<{ id: string; name: string; email: string }[]>([]);
  const [mailGruplari, setMailGruplari] = useState<{ id: number; group_name: string; to_mail: string; cc_mail?: string }[]>([]);
  const [alicilar, setAlicilar] = useState<string[]>([]);
  const [mailGrup, setMailGrup] = useState("");
  useEffect(() => {
    supabase.from("mail_contacts").select("id, name, email").eq("active", true).order("name", { ascending: true }).then(({ data }) => setMailKisileri(data || []));
    supabase.from("mail_groups").select("*").eq("active", true).order("group_name", { ascending: true }).then(({ data }) => setMailGruplari(data || []));
  }, []);
  const [loading, setLoading] = useState(false);

  async function kaydet() {
    if (!toplantiNo.trim()) {
      alert("Toplantı numarası zorunludur.");
      return;
    }

    if (!kararMaddesi.trim()) {
      alert("Karar maddesi zorunludur.");
      return;
    }

    setLoading(true);

    const { error } = await supabase.from("meeting_decisions").insert([
      {
        toplanti_no: toplantiNo.trim(),
        toplanti_tarihi: toplantiTarihi,
        toplanti_turu: toplantiTuru,
        toplanti_yeri: toplantiYeri,
        karar_maddesi: kararMaddesi,
        sorumlu_kisi: ilgiliKisiler,
        birim,
        oncelik,
        termin_tarihi: terminTarihi || null,
        durum,
        yonetici_notu: yoneticiNotu,
      },
    ]);

    setLoading(false);

    if (error) {
      alert("Kayıt hatası: " + error.message);
      return;
    }

    alert("Karar başarıyla kaydedildi.");

    setKararMaddesi("");
    setIlgiliKisiler("");
    setBirim("Üretim");
    setOncelik("Normal");
    setTerminTarihi("");
    setDurum("Bekliyor");
    setYoneticiNotu("");
  }

  async function mailGonder() {
    if (!toplantiNo.trim()) {
      alert("Toplantı numarası boş olamaz.");
      return;
    }

    if (!kararMaddesi.trim()) {
      alert("Karar maddesi boş olamaz.");
      return;
    }

    setLoading(true);

    const grup = mailGruplari.find((g) => String(g.id) === mailGrup);
    const ayir = (x?: string) => String(x || "").split(/[,;]/).map((y) => y.trim()).filter(Boolean);
    const to = [...new Set([...alicilar, ...ayir(grup?.to_mail)])].join(",");
    const cc = ayir(grup?.cc_mail).join(",");
    if (!to) {
      setLoading(false);
      alert("Mail gönderilecek kişi ya da grup seçiniz.");
      return;
    }

    const html = `
      <div style="font-family:Arial;padding:20px">
        <h2>Toplantı Kararı Bildirimi</h2>
        <p><b>Toplantı No:</b> ${toplantiNo}</p>
        <p><b>Toplantı Tarihi:</b> ${toplantiTarihi}</p>
        <p><b>Toplantı Türü:</b> ${toplantiTuru}</p>
        <p><b>Toplantı Yeri:</b> ${toplantiYeri}</p>
        <p><b>Karar:</b> ${kararMaddesi}</p>
        <p><b>İlgili Kişiler:</b> ${ilgiliKisiler}</p>
        <p><b>Birim:</b> ${birim}</p>
        <p><b>Öncelik:</b> ${oncelik}</p>
        <p><b>Termin:</b> ${terminTarihi}</p>
        <p><b>Durum:</b> ${durum}</p>
        <p><b>Yönetici Notu:</b> ${yoneticiNotu}</p>
      </div>
    `;

    const res = await fetch("/api/send-mail", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to,
        cc,
        subject: `Toplantı Kararı Bildirimi - ${toplantiNo}`,
        body: html,
      }),
    });

    const sonuc = await res.json();

    setLoading(false);

    if (!res.ok || !sonuc.ok) {
      alert("Mail gönderilemedi: " + (sonuc.error || "Bilinmeyen hata"));
      return;
    }

    alert("Mail başarıyla gönderildi.");
  }

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />

      <section className="flex-1 p-8 overflow-x-hidden">
        <div className="max-w-6xl mx-auto bg-white rounded-2xl border border-slate-200 p-8 shadow-sm text-slate-900">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900">
                Toplantı Karar Girişi
              </h1>

              <p className="text-slate-600 mt-2">
                Toplantı numarası ile kararları kaydedin ve mail gönderin.
              </p>
            </div>

            <div className="flex gap-3">
              <Link
                href="/decision-records"
                className="bg-slate-200 hover:bg-slate-300 text-slate-900 px-5 py-3 rounded-xl font-semibold"
              >
                Karar Kayıtları
              </Link>

              <Link
                href="/dashboard"
                className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-3 rounded-xl font-semibold"
              >
                Dashboard
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-5">
            <div>
              <label className="font-bold text-slate-800">Toplantı No</label>
              <input
                value={toplantiNo}
                onChange={(e) => setToplantiNo(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
                placeholder="Örn: TPL-2026-001"
              />
            </div>

            <div>
              <label className="font-bold text-slate-800">Toplantı Tarihi</label>
              <input
                type="date"
                value={toplantiTarihi}
                onChange={(e) => setToplantiTarihi(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              />
            </div>

            <div>
              <label className="font-bold text-slate-800">Toplantı Türü</label>
              <select
                value={toplantiTuru}
                onChange={(e) => setToplantiTuru(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                {TOPLANTI_TURLERI.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-800">Toplantı Yeri</label>
              <select
                value={toplantiYeri}
                onChange={(e) => setToplantiYeri(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                <option value="">Toplantı yeri seçiniz</option>
                {TOPLANTI_YERLERI.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="font-bold text-slate-800">Karar Maddesi</label>
              <textarea
                value={kararMaddesi}
                onChange={(e) => setKararMaddesi(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2 h-32 placeholder:text-slate-400"
                placeholder="Toplantı kararını giriniz..."
              />
            </div>

            <div>
              <label className="font-bold text-slate-800">İlgili Kişiler</label>
              <KisiSecici value={ilgiliKisiler} onChange={setIlgiliKisiler} />
            </div>

            <div>
              <label className="font-bold text-slate-800">Birim</label>
              <select
                value={birim}
                onChange={(e) => setBirim(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                {birimler.map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-800">Öncelik</label>
              <select
                value={oncelik}
                onChange={(e) => setOncelik(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                <option>Düşük</option>
                <option>Normal</option>
                <option>Yüksek</option>
                <option>Kritik</option>
              </select>
            </div>

            <div>
              <label className="font-bold text-slate-800">Termin Tarihi</label>
              <input
                type="date"
                value={terminTarihi}
                onChange={(e) => setTerminTarihi(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              />
            </div>

            <div>
              <label className="font-bold text-slate-800">Durum</label>
              <select
                value={durum}
                onChange={(e) => setDurum(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2"
              >
                <option>Bekliyor</option>
                <option>Devam Ediyor</option>
                <option>Tamamlandı</option>
                <option>İptal</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="font-bold text-slate-800">Yönetici Notu</label>
              <textarea
                value={yoneticiNotu}
                onChange={(e) => setYoneticiNotu(e.target.value)}
                className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-3 mt-2 h-24 placeholder:text-slate-400"
                placeholder="Yönetici notu..."
              />
            </div>

            <div className="md:col-span-4">
              <span className="font-bold text-slate-800">Mail Gönderilecek Kişiler</span>
              <select value={mailGrup} onChange={(e) => setMailGrup(e.target.value)} aria-label="Mail grubu" className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-2 mt-2">
                <option value="">Grup seçilmedi</option>
                {mailGruplari.map((g) => <option key={g.id} value={String(g.id)}>{g.group_name} grubu</option>)}
              </select>
              <div className="flex flex-wrap gap-2 mt-2 max-h-40 overflow-y-auto">
                {mailKisileri.map((k) => (
                  <label key={k.id} title={k.email} className="inline-flex items-center gap-1.5 border border-slate-300 rounded-md px-2 py-1 text-sm">
                    <input type="checkbox" checked={alicilar.includes(k.email)} onChange={() => setAlicilar((l) => (l.includes(k.email) ? l.filter((x) => x !== k.email) : [...l, k.email]))} />
                    {k.name}
                  </label>
                ))}
              </div>
              <p className="text-xs text-slate-600 mt-1">Listede yoksa Ayarlar &gt; Mail Ayarları&apos;ndan ekleyin.</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-4 mt-8">
            <button
              onClick={kaydet}
              disabled={loading}
              className="bg-blue-600 hover:bg-blue-700 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-50"
            >
              {loading ? "Kaydediliyor..." : "Kararı Kaydet"}
            </button>

            <button
              onClick={mailGonder}
              disabled={loading}
              className="bg-emerald-600 hover:bg-emerald-700 text-white px-6 py-3 rounded-xl font-semibold disabled:opacity-50"
            >
              Mail Gönder
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
