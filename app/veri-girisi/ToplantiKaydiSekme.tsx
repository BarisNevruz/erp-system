"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSession } from "next-auth/react";
import Sidebar from "@/components/Sidebar";
import KisiSecici from "@/components/KisiSecici";
import { supabase } from "@/lib/supabase";
import { tarihMetni } from "@/lib/takvim";
import { kisiDegeriniAyir } from "@/lib/kisi";
import { BIRIMLER, TOPLANTI_TURLERI, TOPLANTI_YERLERI, seceneklerle } from "@/lib/listeler";
import { exportXlsx, slugName } from "@/lib/export";
import { belge, wordIndir, yazdirPenceresi } from "@/lib/ziyaret-cikti";
import { disaAktarmaIzni } from "@/lib/yetki-istemci";
import { konusanAdi, konusanSirasi, sureYaz, tutanakGovde, type Karar, type Satir, type ToplantiKaydi } from "@/lib/toplanti-metin";
import { DenemePaneli, metneCevir, sesiSifirla, toplantiSil } from "@/lib/toplanti-ses";
import { dosyadanAl, eskiSesleriSil, kayitBaslat, sesGetir, sesSil, sonrakiParca, type Kayitci } from "@/lib/toplanti-kayit";

const KUTU = "w-full bg-white border border-slate-300 text-slate-900 rounded-lg px-3 py-2 mt-1";
const KART = "bg-white rounded-2xl border border-slate-200 p-6 shadow-sm";
const ANA = "bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold disabled:opacity-50";
const YAN = "bg-white border border-slate-300 text-slate-900 px-4 py-2 rounded-lg font-semibold disabled:opacity-50";
const SAYFA = 15;
const TERIMLER = "dorse, treyler, şase, lowbed, platform, römork, kingpin, dingil, makas, hardox, strenx, S700MC, MC700, abkant, lazer kesim, büküm, kumlama, metalizasyon, astar, gazaltı kaynağı, punta, fikstür, termin, imalat no, iş emri, sevk";
const LISTE = "id, toplanti_no, toplanti_tarihi, toplanti_turu, toplanti_yeri, sure_sn, durum, olusturan, created_at";
type Taslak = { m: string; no: number[]; sorumlu: string; birim: string; oncelik: string; termin: string };

export default function ToplantiKaydiSekme() {
  const [liste, setListe] = useState<ToplantiKaydi[]>([]);
  const [ara, setAra] = useState("");
  const [sayfa, setSayfa] = useState(0);
  const [k, setK] = useState<ToplantiKaydi | null>(null);
  const [form, setForm] = useState({ no: "", tarih: tarihMetni(new Date()), tur: TOPLANTI_TURLERI[0] as string, yer: "", katilanlar: "" });
  const [onay, setOnay] = useState(false);
  const [terimler, setTerimler] = useState(TERIMLER);
  const [kaydeden, setKaydeden] = useState<"" | "kayit" | "durdu">("");
  const [sure, setSure] = useState(0);
  const [seviye, setSeviye] = useState(0);
  const [sesUrl, setSesUrl] = useState<string[]>([]);
  const [sesSure, setSesSure] = useState<number[]>([]);
  const [mesgul, setMesgul] = useState("");
  const [hata, setHata] = useState("");
  const [bilgi, setBilgi] = useState("");
  const [secili, setSecili] = useState<number[]>([]);
  const [karar, setKarar] = useState<Taslak | null>(null);
  const [kararlar, setKararlar] = useState<Karar[]>([]);
  const kayitci = useRef<Kayitci | null>(null);
  const calan = useRef<HTMLAudioElement>(null);
  const bekleyen = useRef<{ id: string; veri: Partial<ToplantiKaydi> } | null>(null);
  const zaman = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const yukle = useCallback(async () => {
    const { data, error } = await supabase.from("toplanti_kayitlari").select(LISTE).order("created_at", { ascending: false }).limit(1000);
    if (error) setHata("Kayıtlar okunamadı: " + error.message); else setListe((data || []) as any);
  }, []);
  useEffect(() => { void yukle(); void eskiSesleriSil().catch(() => {}); }, [yukle]);

  // Kayıt sürerken sayfa kapanmasın, sekme yenilenmesin.
  useEffect(() => {
    (window as any).__sesKaydiSuruyor = !!kaydeden || !!mesgul;
    const uyar = (e: BeforeUnloadEvent) => { if (kaydeden || mesgul) e.preventDefault(); };
    window.addEventListener("beforeunload", uyar);
    const t = kaydeden ? setInterval(() => { const c = kayitci.current; if (c) { setSure(c.sure()); setSeviye(c.seviye()); } }, 200) : undefined;
    return () => { window.removeEventListener("beforeunload", uyar); clearInterval(t); };
  }, [kaydeden, mesgul]);

  const simdiYaz = useCallback(async () => {
    clearTimeout(zaman.current); const b = bekleyen.current; if (!b) return; bekleyen.current = null;
    const { error } = await supabase.from("toplanti_kayitlari").update(b.veri).eq("id", b.id);
    if (error) { bekleyen.current = { id: b.id, veri: { ...b.veri, ...(bekleyen.current as any)?.veri } }; setHata("Değişiklik kaydedilemedi: " + error.message); } else setBilgi("Kaydedildi");
  }, []);
  useEffect(() => () => { (window as any).__sesKaydiSuruyor = false; void kayitci.current?.bitir(); void simdiYaz(); }, [simdiYaz]);

  function degistir(veri: Partial<ToplantiKaydi>) {
    if (!k) return;
    setK({ ...k, ...veri }); setBilgi("Kaydediliyor…");
    bekleyen.current = { id: k.id, veri: { ...bekleyen.current?.veri, ...veri } };
    clearTimeout(zaman.current); zaman.current = setTimeout(() => void simdiYaz(), 1000);
  }
  const kararOku = async (no: string) => { const { data } = await supabase.from("meeting_decisions").select("karar_maddesi, sorumlu_kisi, birim, oncelik, termin_tarihi, durum").eq("toplanti_no", no).order("created_at", { ascending: true }); setKararlar((data || []) as any); };
  const sesOku = async (id: string) => { const p = await sesGetir(id).catch(() => []); setSesUrl((u) => { u.forEach((x) => URL.revokeObjectURL(x)); return p.map((x) => URL.createObjectURL(x.ses)); }); setSesSure(p.map((x) => x.sure)); return p; };

  async function ac(id: string) {
    await simdiYaz(); setHata(""); setBilgi(""); setSecili([]); setKarar(null);
    const { data, error } = await supabase.from("toplanti_kayitlari").select("id, toplanti_no, toplanti_tarihi, toplanti_turu, toplanti_yeri, katilanlar, onay_alindi, onay_zamani, olusturan, sure_sn, durum, satirlar, konusanlar, created_at").eq("id", id).maybeSingle();
    if (error || !data) return setHata("Kayıt açılamadı: " + (error?.message || "bulunamadı"));
    setK({ ...(data as any), satirlar: (data as any).satirlar || [], konusanlar: (data as any).konusanlar || {} });
    await Promise.all([kararOku((data as any).toplanti_no), sesOku(id)]); window.scrollTo(0, 0);
  }
  async function kapat() { await simdiYaz(); setK(null); setBilgi(""); setHata(""); setSecili([]); setKarar(null); await sesOku("-"); await yukle(); }

  async function olustur() {
    if (!form.no.trim()) return setHata("Toplantı numarası zorunludur.");
    if (!form.tarih) return setHata("Toplantı tarihi zorunludur.");
    if (!onay) return setHata("Önce katılanlara haber verip onay kutusunu işaretleyin.");
    const s: any = await getSession(); setHata("");
    const { data, error } = await supabase.from("toplanti_kayitlari").insert([{ toplanti_no: form.no.trim(), toplanti_tarihi: form.tarih, toplanti_turu: form.tur, toplanti_yeri: form.yer || null, katilanlar: form.katilanlar || null, onay_alindi: true, onay_zamani: new Date().toISOString(), olusturan: s?.user?.email || null, durum: "Metin yok", sure_sn: 0, satirlar: [], konusanlar: {} }]).select("id").single();
    if (error || !data) return setHata("Kayıt açılamadı: " + (error?.message || ""));
    setOnay(false); setForm({ ...form, no: "", katilanlar: "" }); await ac((data as any).id); await yukle();
  }

  async function dene(ad: string, f: () => Promise<void>) { setHata(""); setBilgi(""); setMesgul(ad); try { await f(); } catch (e: any) { setHata(String(e?.message || e)); } finally { setMesgul(""); } }
  const yenisi = () => !k!.satirlar.length || confirm("Yeni ses alınırsa şimdiki metin silinir. Devam edilsin mi?");
  const sesDegisti = async (id: string) => { const p = await sesOku(id), sn = Math.round(p.reduce((a, x) => a + x.sure, 0)); await supabase.from("toplanti_kayitlari").update({ sure_sn: sn, satirlar: [], konusanlar: {}, durum: "Metin yok" }).eq("id", id); setK((x) => (x ? { ...x, sure_sn: sn, satirlar: [], konusanlar: {}, durum: "Metin yok" } : x)); };

  const baslat = (devam: boolean) => dene("Mikrofon açılıyor", async () => {
    if (!k) return; if (!devam && !yenisi()) return;
    // Eski ses ancak mikrofon açılınca silinir; izin verilmezse kayıp olmaz.
    const n = await sonrakiParca(k.id);
    kayitci.current = await kayitBaslat(k.id, n, (h) => setHata(h)); setSure(0); setKaydeden("kayit");
    if (!devam) { await sesSil(k.id, n); setSesUrl([]); setSesSure([]); await sesiSifirla(k.id); }
  });
  const bitir = () => dene("Kayıt kapatılıyor", async () => { const c = kayitci.current; if (!c || !k) return; kayitci.current = null; await c.bitir(); setKaydeden(""); await sesDegisti(k.id); setBilgi("Kayıt bitti. Şimdi Metne çevir'e basın."); });
  const dosya = (f?: File) => f && dene("Dosya okunuyor", async () => { if (!k || !yenisi()) return; await sesiSifirla(k.id); await dosyadanAl(k.id, f, setMesgul); await sesDegisti(k.id); setBilgi("Dosya alındı. Şimdi Metne çevir'e basın."); });
  const cevir = () => dene("Ses hazırlanıyor", async () => {
    if (!k) return; const p = await sesGetir(k.id); if (!p.length) throw new Error("Bu bilgisayarda ses yok. Kaydı yapan bilgisayardan çevirin ya da ses dosyasını yükleyin.");
    const ozel = [...kisiDegeriniAyir(k.katilanlar), ...terimler.split(/[,\n]/)].map((x) => x.trim()).filter(Boolean);
    const { satirlar, uyari } = await metneCevir({ id: k.id, parcalar: p, terimler: ozel, durum: setMesgul });
    if (!satirlar.length) throw new Error("Seste konuşma bulunamadı. Kaydı dinleyip mikrofonu denetleyin.");
    await metinGeldi(satirlar, {}); if (uyari) setHata(uyari);
  });
  async function metinGeldi(satirlar: Satir[], konusanlar: Record<string, string>) {
    if (!k) return; const veri = { satirlar, konusanlar, durum: "Metin hazır", sure_sn: Math.round(sesSure.reduce((a, x) => a + x, 0)) || k.sure_sn || Math.round((satirlar[satirlar.length - 1]?.b || 0) + 5) };
    const { error } = await supabase.from("toplanti_kayitlari").update(veri).eq("id", k.id); if (error) throw new Error("Metin kaydedilemedi: " + error.message);
    setK((x) => (x ? { ...x, ...veri } : x)); setBilgi("Metin hazır. Konuşanlara ad verin, hataları düzeltin.");
  }
  const sil = (x: ToplantiKaydi) => { if (confirm(`${x.toplanti_no} numaralı ses kaydı ve metni silinsin mi? Geri alınamaz. Girilmiş kararlar silinmez.`)) void dene("Siliniyor", async () => { bekleyen.current = null; await toplantiSil(x.id); await sesSil(x.id); setK(null); await yukle(); }); };

  function cal(b: number) {
    const a = calan.current; if (!a || !sesUrl.length) return;
    let i = 0, bas = 0; while (i < sesSure.length - 1 && b >= bas + sesSure[i]) bas += sesSure[i++];
    const git = () => { a.currentTime = Math.max(0, b - bas - 1); void a.play(); };
    if (a.src !== sesUrl[i]) { a.src = sesUrl[i]; a.onloadedmetadata = git; } else git();
  }
  function kararAc(nolar: number[]) { if (!k) return; const s = [...nolar].sort((a, b) => a - b), ad = k.konusanlar[k.satirlar[s[0]].k] || ""; setKarar({ m: s.map((i) => k.satirlar[i].m).join(" "), no: s, sorumlu: ad, birim: "Üretim", oncelik: "Normal", termin: "" }); }
  const kararKaydet = () => dene("Karar kaydediliyor", async () => {
    if (!k || !karar) return; if (!karar.m.trim()) throw new Error("Karar maddesi zorunludur.");
    const { error } = await supabase.from("meeting_decisions").insert([{ toplanti_no: k.toplanti_no, toplanti_tarihi: k.toplanti_tarihi, toplanti_turu: k.toplanti_turu || "", toplanti_yeri: k.toplanti_yeri || "", karar_maddesi: karar.m.trim(), sorumlu_kisi: karar.sorumlu, birim: karar.birim, oncelik: karar.oncelik, termin_tarihi: karar.termin || null, durum: "Bekliyor", yonetici_notu: "" }]);
    if (error) throw new Error("Karar kaydedilemedi: " + error.message);
    degistir({ satirlar: k.satirlar.map((s, i) => (karar.no.includes(i) ? { ...s, karar: true } : s)) }); setKarar(null); setSecili([]); await kararOku(k.toplanti_no); setBilgi("Karar, Kayıtlar > Toplantı Kararları listesine eklendi.");
  });

  const sira = k ? konusanSirasi(k.satirlar) : [];
  const baslik = k ? `Toplantı Tutanağı - ${k.toplanti_no}` : "";
  const ad = k ? `tutanak-${slugName(k.toplanti_no)}-${k.toplanti_tarihi}` : "";
  const excel = () => k && exportXlsx([
    { name: "Kararlar", rows: kararlar.map((x, i) => ({ No: i + 1, Karar: x.karar_maddesi, Sorumlu: kisiDegeriniAyir(x.sorumlu_kisi).join(", "), Birim: x.birim, Öncelik: x.oncelik, Termin: x.termin_tarihi, Durum: x.durum })) },
    { name: "Konuşmalar", rows: k.satirlar.map((s) => ({ Dakika: sureYaz(s.b), Konuşan: konusanAdi(s.k, sira, k.konusanlar), Konuşma: s.m, Karar: s.karar ? "Evet" : "" })) },
  ], ad);

  const q = ara.trim().toLocaleLowerCase("tr-TR");
  const suzulen = liste.filter((x) => !q || `${x.toplanti_no} ${x.toplanti_turu} ${x.toplanti_yeri} ${x.toplanti_tarihi}`.toLocaleLowerCase("tr-TR").includes(q));
  const sayfaSay = Math.max(1, Math.ceil(suzulen.length / SAYFA)), sn = Math.min(sayfa, sayfaSay - 1);
  const mesaj = <>
    {hata && <p role="alert" className="mt-3 rounded-lg bg-red-50 border border-red-300 text-red-900 text-sm px-3 py-2">{hata}</p>}
    {(mesgul || bilgi) && <p role="status" className="mt-3 rounded-lg bg-sky-50 border border-sky-300 text-sky-900 text-sm px-3 py-2">{mesgul ? mesgul + "…" : bilgi}</p>}
  </>;

  return (
    <main className="min-h-screen bg-slate-100 flex">
      <Sidebar fullName="Barış Nevruz" role="Yönetici" />
      <section className="flex-1 p-4 md:p-8 overflow-x-hidden">
        <div className="max-w-6xl mx-auto space-y-6 text-slate-900">
          {DenemePaneli && <DenemePaneli ornek={(s, a) => { if (!k) return setHata("Önce toplantı kaydı açın, sonra örnek metni getirin."); void dene("Örnek metin geliyor", () => metinGeldi(s, a)); }} />}

          {!k && <>
            <div className={KART}>
              <h1 className="text-2xl font-bold">Toplantı Ses Kaydı</h1>
              <p className="text-slate-600 mt-1">Toplantıyı kaydedin, konuşmalar yazıya çevrilsin, kararları metinden seçip kaydedin.</p>
              {mesaj}
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
                <label className="font-semibold">Toplantı no *<input className={KUTU} value={form.no} onChange={(e) => setForm({ ...form, no: e.target.value })} placeholder="Örnek: TPL-2026-011" /><span className="block text-xs font-normal text-slate-600 mt-1">Kararlar bu numarayla kaydedilir.</span></label>
                <label className="font-semibold">Tarih *<input type="date" className={KUTU} value={form.tarih} onChange={(e) => setForm({ ...form, tarih: e.target.value })} /></label>
                <label className="font-semibold">Tür<select className={KUTU} value={form.tur} onChange={(e) => setForm({ ...form, tur: e.target.value })}>{TOPLANTI_TURLERI.map((x) => <option key={x}>{x}</option>)}</select></label>
                <label className="font-semibold">Yer<select className={KUTU} value={form.yer} onChange={(e) => setForm({ ...form, yer: e.target.value })}><option value="">Seçilmedi</option>{TOPLANTI_YERLERI.map((x) => <option key={x}>{x}</option>)}</select></label>
                <div className="md:col-span-4"><span className="font-semibold">Katılanlar</span><KisiSecici value={form.katilanlar} onChange={(v) => setForm({ ...form, katilanlar: v })} /><span className="block text-xs text-slate-600 mt-1">Adlar daha doğru yazılır, konuşanlara ad verirken listede çıkar.</span></div>
              </div>
              <div className="mt-4 rounded-lg bg-amber-50 border border-amber-300 text-amber-950 px-4 py-3">
                <p><b>Kayıttan önce okuyun:</b> &quot;Bu toplantı yazıya dökülmek için kaydedilecek. Ses, yurt dışındaki bir yazıya çevirme servisine gönderilecek ve metin çıkınca oradan silinecek. İtirazı olan var mı?&quot;</p>
                <label className="flex items-start gap-2 mt-2 font-semibold"><input type="checkbox" className="mt-1" checked={onay} onChange={(e) => setOnay(e.target.checked)} />Bunu bütün katılanlara söyledim, hepsi kabul etti.</label>
              </div>
              <button className={ANA + " mt-4"} disabled={!onay || !!mesgul} onClick={olustur}>Toplantı kaydını aç</button>
            </div>

            <div className={KART}>
              <div className="flex flex-wrap items-center gap-3 mb-3"><h2 className="text-lg font-bold mr-auto">Önceki kayıtlar ({suzulen.length})</h2><input aria-label="Kayıtlarda ara" className="border border-slate-300 rounded-lg px-3 py-2 bg-white" placeholder="No, tür, yer veya tarih ara" value={ara} onChange={(e) => { setAra(e.target.value); setSayfa(0); }} /></div>
              {!suzulen.length ? <p className="text-slate-600">{liste.length ? "Aramaya uyan kayıt yok." : "Henüz ses kaydı yok."}</p> :
                <div className="overflow-x-auto"><table className="w-full text-sm"><thead><tr className="text-left border-b border-slate-300"><th className="py-2 pr-3">Toplantı no</th><th className="pr-3">Tarih</th><th className="pr-3">Tür</th><th className="pr-3">Süre</th><th className="pr-3">Durum</th><th></th></tr></thead><tbody>
                  {suzulen.slice(sn * SAYFA, sn * SAYFA + SAYFA).map((x) => <tr key={x.id} className="border-b border-slate-200"><td className="py-2 pr-3 font-semibold">{x.toplanti_no}</td><td className="pr-3">{x.toplanti_tarihi?.split("-").reverse().join(".")}</td><td className="pr-3">{x.toplanti_turu}</td><td className="pr-3">{sureYaz(x.sure_sn || 0)}</td><td className="pr-3">{x.durum}</td><td className="text-right whitespace-nowrap"><button className="text-blue-700 font-semibold mr-4" onClick={() => ac(x.id)}>Aç</button><button className="text-red-700 font-semibold" onClick={() => sil(x)}>Sil</button></td></tr>)}
                </tbody></table></div>}
              {sayfaSay > 1 && <div className="flex items-center justify-end gap-3 mt-3 text-sm"><button className={YAN} disabled={!sn} onClick={() => setSayfa(sn - 1)}>‹ Önceki</button><span>{sn + 1} / {sayfaSay}</span><button className={YAN} disabled={sn >= sayfaSay - 1} onClick={() => setSayfa(sn + 1)}>Sonraki ›</button></div>}
            </div>
          </>}

          {k && <>
            <div className={KART}>
              <div className="flex flex-wrap items-start gap-3"><div className="mr-auto"><h1 className="text-2xl font-bold">{k.toplanti_no}</h1><p className="text-slate-600">{[k.toplanti_tarihi?.split("-").reverse().join("."), k.toplanti_turu, k.toplanti_yeri, kisiDegeriniAyir(k.katilanlar).join(", ")].filter(Boolean).join(" · ")}</p></div><button className={YAN} disabled={!!kaydeden || !!mesgul} onClick={kapat}>‹ Kayıtlara dön</button></div>
              {mesaj}

              {!kaydeden && <div className="flex flex-wrap items-center gap-3 mt-4">
                {!sesUrl.length && <button className="bg-red-600 hover:bg-red-700 text-white px-5 py-3 rounded-lg font-semibold disabled:opacity-50" disabled={!!mesgul} onClick={() => baslat(false)}>● Kaydı başlat</button>}
                {!!sesUrl.length && <button className={k.satirlar.length ? YAN : ANA} disabled={!!mesgul} onClick={() => (!k.satirlar.length || confirm("Metin servisten ilk geldiği haline dönecek, düzeltmeleriniz silinecek. Devam edilsin mi?")) && cevir()}>{k.satirlar.length ? "Metni ilk haline döndür" : "Metne çevir"}</button>}
                {!!sesUrl.length && !k.satirlar.length && <button className={YAN} disabled={!!mesgul} onClick={() => baslat(true)}>Kayda devam et</button>}
                {!!sesUrl.length && <button className={YAN} disabled={!!mesgul} onClick={() => baslat(false)}>Baştan kaydet</button>}
                <label className={YAN + " cursor-pointer " + (mesgul ? "opacity-50 pointer-events-none" : "")}>Ses dosyası yükle<input type="file" className="sr-only" accept="audio/*,.mp3,.m4a,.wav,.ogg,.opus,.webm,.aac,.flac,.amr" onChange={(e) => { const x = e.target.files?.[0]; e.target.value = ""; dosya(x); }} /></label>
              </div>}
              {kaydeden && <div className="mt-4 rounded-lg border-2 border-red-500 px-4 py-4">
                <div className="flex flex-wrap items-center gap-4"><b className="text-red-700">{kaydeden === "kayit" ? "● KAYITTA" : "❚❚ DURAKLATILDI"}</b><span className="text-3xl font-bold tabular-nums">{sureYaz(sure)}</span>
                  <div className="flex-1 min-w-40 h-4 rounded bg-slate-200 overflow-hidden" role="meter" aria-label="Ses seviyesi" aria-valuenow={Math.round(seviye * 100)} aria-valuemin={0} aria-valuemax={100}><div className="h-full bg-emerald-600" style={{ width: seviye * 100 + "%" }} /></div>
                  {kaydeden === "kayit" ? <button className={YAN} onClick={() => { kayitci.current?.duraklat(); setKaydeden("durdu"); }}>Duraklat</button> : <button className={YAN} onClick={() => { kayitci.current?.surdur(); setKaydeden("kayit"); }}>Sürdür</button>}
                  <button className={ANA} onClick={bitir}>■ Kaydı bitir</button></div>
                <p className="text-sm text-slate-600 mt-2">Konuşurken yeşil çubuk oynamalı. Oynamıyorsa mikrofonu denetleyin. Bu sayfayı kapatmayın, bilgisayarı uykuya almayın.</p>
              </div>}
              {!kaydeden && !!sesUrl.length && <div className="mt-4"><audio ref={calan} controls src={sesUrl[0]} className="w-full" /><p className="text-xs text-slate-600 mt-1">Ses süresi {sureYaz(sesSure.reduce((a, x) => a + x, 0))}. Yalnız bu bilgisayarda durur, 7 gün sonra kendiliğinden silinir. <button className="text-red-700 font-semibold" onClick={() => confirm("Ses bu bilgisayardan silinsin mi? Metin durur.") && dene("Siliniyor", async () => { await sesSil(k.id); await sesOku(k.id); })}>Sesi şimdi sil</button></p></div>}
              {!k.satirlar.length && !kaydeden && <details className="mt-4"><summary className="cursor-pointer font-semibold">Özel kelimeler (isteğe bağlı)</summary><textarea aria-label="Özel kelimeler" className={KUTU + " h-24"} value={terimler} onChange={(e) => setTerimler(e.target.value)} /><p className="text-xs text-slate-600">Toplantıda geçecek ürün, malzeme ve firma adlarını virgülle ekleyin. Bu liste doğru yazılsınlar diye servise gönderilir.</p></details>}
            </div>

            {!!k.satirlar.length && <div className={KART}>
              <h2 className="text-lg font-bold">Konuşanlar</h2>
              <p className="text-sm text-slate-600">Adı bir kez yazın, bütün satırlarda değişir.</p>
              <datalist id="toplanti-katilan">{kisiDegeriniAyir(k.katilanlar).map((x) => <option key={x} value={x} />)}</datalist>
              <div className="flex flex-wrap gap-3 mt-2">{sira.map((x, i) => <label key={x} className="text-sm font-semibold">Konuşan {i + 1}<input list="toplanti-katilan" className={KUTU} placeholder="Ad Soyad" value={k.konusanlar[x] || ""} onChange={(e) => degistir({ konusanlar: { ...k.konusanlar, [x]: e.target.value } })} /></label>)}</div>
              {sesUrl.length > 1 && <p className="text-xs text-slate-600 mt-2">Uzun kayıt {sesUrl.length} bölüm halinde çevrildi. Aynı kişi her bölümde ayrı numara alır, adını hepsine yazın.</p>}
            </div>}

            {!!k.satirlar.length && <div className={KART}>
              <div className="flex flex-wrap items-center gap-2 mb-3"><h2 className="text-lg font-bold mr-auto">Konuşmalar</h2>
                <button className={ANA} disabled={!secili.length || !!mesgul} onClick={() => kararAc(secili)}>Seçilenleri karar yap{secili.length ? ` (${secili.length})` : ""}</button>
                <button className={YAN} onClick={() => disaAktarmaIzni() && yazdirPenceresi(belge(baslik, tutanakGovde(k, kararlar), true))}>PDF indir</button>
                <button className={YAN} onClick={() => wordIndir(baslik, tutanakGovde(k, kararlar), ad)}>Word indir</button>
                <button className={YAN} onClick={excel}>Excel indir</button></div>
              <div className="divide-y divide-slate-200">{k.satirlar.map((s, i) => <div key={i}>
                <div className={"flex flex-wrap md:flex-nowrap items-start gap-3 py-2 " + (s.karar ? "bg-emerald-50" : "")}>
                  <input type="checkbox" aria-label={`${i + 1}. satırı seç`} className="mt-2" checked={secili.includes(i)} onChange={() => setSecili((l) => (l.includes(i) ? l.filter((x) => x !== i) : [...l, i]))} />
                  <button className="text-blue-700 tabular-nums text-sm mt-1 disabled:text-slate-600" disabled={!sesUrl.length} title="Buradan dinle" onClick={() => cal(s.b)}>{sesUrl.length ? "▶ " : ""}{sureYaz(s.b)}</button>
                  <b className="w-40 shrink-0 mt-1 text-sm">{konusanAdi(s.k, sira, k.konusanlar)}{s.karar && <span className="block text-emerald-800">✓ Karar yapıldı</span>}</b>
                  <textarea aria-label={`${i + 1}. konuşma`} rows={Math.max(1, Math.ceil(s.m.length / 90))} className="flex-1 min-w-60 bg-transparent border border-transparent hover:border-slate-300 focus:border-blue-500 rounded px-2 py-1 text-slate-900" value={s.m} onChange={(e) => degistir({ satirlar: k.satirlar.map((x, j) => (j === i ? { ...x, m: e.target.value } : x)) })} />
                  <button className="text-blue-700 text-sm font-semibold mt-1 whitespace-nowrap" onClick={() => kararAc([i])}>Karar yap</button>
                </div>
                {karar && karar.no[karar.no.length - 1] === i && <div className="rounded-lg border-2 border-blue-500 p-4 my-2 grid grid-cols-1 md:grid-cols-4 gap-3">
                  <label className="md:col-span-4 font-semibold">Karar maddesi<textarea autoFocus className={KUTU + " h-20"} value={karar.m} onChange={(e) => setKarar({ ...karar, m: e.target.value })} /><span className="block text-xs font-normal text-slate-600">Konuşmayı kısa ve net bir karara çevirin.</span></label>
                  <div className="md:col-span-4"><span className="font-semibold">Sorumlu</span><KisiSecici value={karar.sorumlu} onChange={(v) => setKarar({ ...karar, sorumlu: v })} /></div>
                  <label className="font-semibold">Birim<select className={KUTU} value={karar.birim} onChange={(e) => setKarar({ ...karar, birim: e.target.value })}>{seceneklerle(BIRIMLER, karar.birim).map((x) => <option key={x}>{x}</option>)}</select></label>
                  <label className="font-semibold">Öncelik<select className={KUTU} value={karar.oncelik} onChange={(e) => setKarar({ ...karar, oncelik: e.target.value })}>{["Düşük", "Normal", "Yüksek", "Kritik"].map((x) => <option key={x}>{x}</option>)}</select></label>
                  <label className="font-semibold">Termin<input type="date" className={KUTU} value={karar.termin} onChange={(e) => setKarar({ ...karar, termin: e.target.value })} /></label>
                  <div className="flex items-end gap-2"><button className={ANA} disabled={!!mesgul} onClick={kararKaydet}>Kararı kaydet</button><button className={YAN} onClick={() => setKarar(null)}>Vazgeç</button></div>
                </div>}
              </div>)}</div>
              <h2 className="text-lg font-bold mt-6">Bu toplantının kararları ({kararlar.length})</h2>
              <ol className="list-decimal ml-6 mt-1 space-y-1">{kararlar.map((x, i) => <li key={i}>{x.karar_maddesi} <span className="text-slate-600">({[kisiDegeriniAyir(x.sorumlu_kisi).join(", ") || "sorumlu yok", x.termin_tarihi ? x.termin_tarihi.split("-").reverse().join(".") : "termin yok"].join(", ")})</span></li>)}</ol>
            </div>}
          </>}
        </div>
      </section>
    </main>
  );
}
