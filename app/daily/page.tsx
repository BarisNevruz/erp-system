"use client";
import Sidebar from "@/components/Sidebar";
import { useTatiller } from "@/components/TakvimSeridi";
import { kayitMesaisi, mesaiEki, mesaileriGetir } from "@/lib/mesai";
import CalismaAlani from "@/components/CalismaAlani";
import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { tarihMetni } from "@/lib/takvim";
import { kisileriGetir, type Kisi } from "@/lib/kisi";
import { adamSaat, bosCalisma, calismaDolu, calismaHatasi, calismaUyarisi, faaliyetKaydet, faaliyetSatiri, isleriGetir, kayitAdamSaat, saatYaz, yapanYaz, type Calisma, type FaaliyetKaydi, type IsSecenek } from "@/lib/calisma";

type Satir = { no: number; metin: string; calisma: Calisma };
let sayac = 0;
const bos = (n: number): Satir[] => Array.from({ length: n }, () => ({ no: ++sayac, metin: "", calisma: bosCalisma() }));

export default function DailyPage() {
  const [tarih, setTarih] = useState(tarihMetni(new Date()));
  const [satirlar, setSatirlar] = useState<Satir[]>(() => bos(5));
  const [isler, setIsler] = useState<IsSecenek[]>([]);
  const [kisiler, setKisiler] = useState<Kisi[]>([]);
  const [kayitli, setKayitli] = useState<FaaliyetKaydi[]>([]);
  const [mesai, setMesai] = useState<Map<string, number>>(new Map());
  const { harita: tatiller } = useTatiller();
  const [durum, setDurum] = useState("");
  const [hata, setHata] = useState("");
  const [mesgul, setMesgul] = useState(false);

  const gunuGetir = useCallback(async () => {
    if (!tarih) return setKayitli([]);
    const mesaiIstegi = mesaileriGetir("faaliyet_id");
    const { data, error } = await supabase.from("daily_activities").select("*").eq("activity_date", tarih).order("item_no", { ascending: true });
    if (error) setHata("Günün kayıtları okunamadı: " + error.message); else setKayitli(data || []);
    const m = await mesaiIstegi;
    if (m.hata) setHata("Fazla mesailer okunamadı: " + m.hata); else setMesai(m.veri);
  }, [tarih]);
  useEffect(() => { void gunuGetir(); }, [gunuGetir]);
  useEffect(() => {
    void Promise.all([isleriGetir(), kisileriGetir(true)]).then(([i, k]) => {
      setIsler(i.veri); setKisiler(k.veri);
      const h = [i.hata && "İş listesi alınamadı: " + i.hata, k.hata && "Kişi listesi alınamadı: " + k.hata].filter(Boolean).join(" | "); if (h) setHata(h);
    });
  }, []);

  // Yarım kalan satırlar, başka sekmeye geçilince silinmesin.
  const yarim = satirlar.some((s) => s.metin.trim() || s.calisma.production_id || calismaDolu(s.calisma));
  useEffect(() => { const w = window as any; w.__yarimGiris = { ...w.__yarimGiris, "gunluk-faaliyet": yarim }; return () => { w.__yarimGiris = { ...w.__yarimGiris, "gunluk-faaliyet": false }; }; }, [yarim]);

  const degis = (no: number, x: Partial<Satir>) => setSatirlar((l) => l.map((s) => (s.no === no ? { ...s, ...x } : s)));

  async function kaydet() {
    setHata(""); setDurum("");
    if (!tarih) return setHata("Tarih seçin.");
    const dolu = satirlar.filter((s) => s.metin.trim() || s.calisma.production_id || calismaDolu(s.calisma));
    if (!dolu.length) return setHata("Kaydedilecek faaliyet yok. En az bir satıra yapılan işi yazın.");
    for (const s of dolu) {
      const n = satirlar.indexOf(s) + 1, h = !s.metin.trim() ? "Yapılan iş yazılmamış." : calismaHatasi(s.calisma);
      if (h) return setHata(`${n}. satır: ${h}`);
    }
    const saatsiz = dolu.filter((s) => s.calisma.production_id && !adamSaat(s.calisma)).map((s) => satirlar.indexOf(s) + 1);
    if (saatsiz.length && !confirm(`${saatsiz.join(", ")}. satırda yapan kişi ve saat girilmemiş. Bu işlerin adam-saati hesaplanmaz. Yine de kaydedilsin mi?`)) return;
    setMesgul(true);
    try {
      const u = await calismaUyarisi(tarih, dolu.map((s) => s.calisma));
      if (u.hata) return setHata("Önceki saatler okunamadı: " + u.hata);
      if (u.uyari && !confirm(u.uyari + "\n\nYine de kaydedilsin mi?")) return;
      const r = await faaliyetKaydet(tarih, dolu, isler);
      if (r.hata) return setHata("Kayıt hatası: " + r.hata);
      const as = dolu.reduce((t, s) => t + adamSaat(s.calisma), 0);
      const fm = await kayitMesaisi("faaliyet_id", r.idler);
      setDurum(`${dolu.length} faaliyet kaydedildi (Madde ${r.ilk}${r.son > r.ilk ? "-" + r.son : ""})${as ? `, ${saatYaz(as)} adam-saat işlendi${mesaiEki(fm)}` : ""}.`);
      setSatirlar(bos(5)); await gunuGetir();
    } finally { setMesgul(false); }
  }

  async function whatsapp() {
    const { data: l, error } = await supabase.from("daily_activities").select("*").eq("activity_date", tarih).order("item_no", { ascending: true });
    if (error) return alert("Faaliyetler alınamadı: " + error.message);
    if (!l?.length) return alert("Bu tarih için kayıtlı faaliyet bulunamadı.");
    const { data: g } = await supabase.from("whatsapp_groups").select("*").eq("group_name", "Yönetim").eq("active", true).limit(1);
    if (!g?.[0]?.link) return alert("Yönetim WhatsApp grup linki bulunamadı.");
    const mm = await mesaileriGetir("faaliyet_id");
    if (mm.hata) return alert("Fazla mesailer alınamadı: " + mm.hata);
    const fm = l.reduce((t: number, k: any) => t + (mm.veri.get(k.id) || 0), 0);
    const cizgi = "--------------------------------\n", as = l.reduce((t: number, k: any) => t + kayitAdamSaat(k), 0);
    await navigator.clipboard.writeText(`GÜNLÜK FAALİYET RAPORU\nTarih: ${tarih}\n${cizgi}${l.map((k: any) => faaliyetSatiri(k, mm.veri.get(k.id)) + "\n").join("")}${cizgi}${as ? `Toplam: ${saatYaz(as)} adam-saat${mesaiEki(fm)}\n` : ""}Barış Nevruz`);
    window.open(g[0].link, "_blank");
    alert("WhatsApp mesajı panoya kopyalandı. Açılan gruba Ctrl + V ile yapıştırabilirsiniz.");
  }

  const girilen = satirlar.reduce((t, s) => t + adamSaat(s.calisma), 0), gunluk = kayitli.reduce((t, k) => t + kayitAdamSaat(k), 0), gunlukMesai = kayitli.reduce((t, k) => t + (mesai.get(k.id) || 0), 0);
  const KART = "bg-white border border-slate-200 shadow-sm rounded-2xl p-5 mb-4 text-slate-900";
  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 min-w-0 bg-slate-100 p-4 md:p-6">
        <div className={KART}>
          <h1 className="text-2xl font-bold">Günlük Faaliyet Giriş Ekranı</h1>
          <p className="text-slate-600 mt-1">Yapılan işi yazın, iş bölümünü, yapanları ve kişi başı saati seçin. Adam-saat ve fazla mesai kendiliğinden hesaplanır.</p>
          <div className="flex flex-wrap items-end gap-3 mt-4">
            <label className="font-semibold">Tarih<input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} className="block bg-white border border-slate-300 text-slate-900 rounded-xl px-4 py-2 mt-1" /></label>
            <button onClick={kaydet} disabled={mesgul} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-semibold px-5 py-2.5 disabled:opacity-50">{mesgul ? "Kaydediliyor..." : "Günlük Faaliyet Kaydet"}</button>
            <button onClick={whatsapp} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-semibold px-5 py-2.5">WhatsApp Raporu Hazırla</button>
            <span className="font-semibold">Girilen toplam: {saatYaz(girilen)} adam-saat</span>
          </div>
          {hata && <p role="alert" className="mt-3 rounded-lg bg-red-50 border border-red-300 text-red-900 px-3 py-2">{hata}</p>}
          {durum && <p role="status" className="mt-3 rounded-lg bg-green-50 border border-green-300 text-green-900 px-3 py-2 font-semibold">{durum}</p>}
        </div>

        {satirlar.map((s, i) => (
          <div key={s.no} className={KART} data-faaliyet={i + 1}>
            <label className="font-semibold text-sm">{i + 1}. Yapılan iş<input value={s.metin} onChange={(e) => degis(s.no, { metin: e.target.value })} className="w-full bg-white border border-slate-300 text-slate-900 rounded-xl px-3 py-3 mt-2 mb-3 font-normal" placeholder="Faaliyet giriniz..." /></label>
            <CalismaAlani deger={s.calisma} onChange={(c) => degis(s.no, { calisma: c })} isler={isler} kisiler={kisiler} tarih={tarih} tatiller={tatiller} />
          </div>
        ))}
        <button onClick={() => setSatirlar((l) => [...l, ...bos(5)])} className="bg-white border border-slate-300 text-slate-900 rounded-xl font-semibold px-5 py-2.5 mb-4">+ 5 satır daha ekle</button>

        <div className={KART + " overflow-x-auto"}>
          <h2 className="text-lg font-bold mb-2">Bu tarihte kayıtlı: {kayitli.length} madde, {saatYaz(gunluk)} adam-saat{mesaiEki(gunlukMesai)}</h2>
          {!!kayitli.length && <table data-tf-skip="1" className="w-full text-sm"><thead className="bg-slate-50"><tr>{["Madde", "Yapılan iş", "Üretim no", "Aşama", "İş bölümü", "Yapanlar", "Adam-saat", "Fazla mesai"].map((h) => <th key={h} className="px-2 py-1 text-left">{h}</th>)}</tr></thead><tbody>{kayitli.map((k) => <tr key={k.id} className="border-t border-slate-100"><td className="px-2 py-1">{k.item_no}</td><td className="px-2 py-1">{k.activity_text}</td><td className="px-2 py-1">{k.uretim_no || "-"}</td><td className="px-2 py-1">{k.stage_name || "-"}</td><td className="px-2 py-1">{k.is_kolu || "-"}</td><td className="px-2 py-1">{yapanYaz(k) || "-"}</td><td className="px-2 py-1 font-bold">{kayitAdamSaat(k) ? saatYaz(kayitAdamSaat(k)) : "-"}</td><td className="px-2 py-1 font-bold text-orange-800">{mesai.get(k.id) ? saatYaz(mesai.get(k.id)!) : "-"}</td></tr>)}</tbody></table>}
          <p className="text-xs text-slate-600 mt-2">Düzeltmek için Kayıtlar &gt; Faaliyet Kayıtları&apos;nı kullanın.</p>
        </div>
      </section>
    </main>
  );
}
