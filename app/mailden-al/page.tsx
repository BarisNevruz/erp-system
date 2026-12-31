"use client";

import { useEffect, useRef, useState } from "react";
import Sidebar from "@/components/Sidebar";
import { KG_ADI, KG_ALAN, gunAy, kiloToplam, mailTuru, sacOku, siparisOku, type BelgeEki, type Kilolar, type SacTaslak, type SiparisTaslak } from "@/lib/mail-ayristir";
import { ATOLYE, ayniSac, baglamGetir, kayitliSac, kayitliSiparis, sacBagla, sacDoldur, sacEngel, sacFormu, sacKaydet, sayi, siparisBul, siparisDoldur, siparisEngel, siparisFormu, siparisKaydet, type Baglam, type SacFormu, type SiparisFormu } from "@/lib/mail-kaydet";
import type { Mail } from "@/lib/msg-oku";
import { yeniUstte } from "@/lib/siralama";

type Kart = { id: string; dosya: string; mail?: Mail; hata?: string; tur?: "siparis" | "sac" | ""; no: number } & Partial<{ siparis: SiparisTaslak; sf: SiparisFormu; sac: SacTaslak; cf: SacFormu; engel: string[]; sonuc: string[] }>;
const kutu = "w-full bg-white border border-slate-300 rounded-lg px-2 py-1.5 text-sm";
const kgYaz = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });

function Alan({ ad, zorunlu, children }: { ad: string; zorunlu?: boolean; children: React.ReactNode }) {
  return <label className="block text-xs font-semibold text-slate-700">{ad}{zorunlu && <span className="text-red-700"> *</span>}<span className="block mt-1 font-normal">{children}</span></label>;
}

async function dosyaOku(f: File): Promise<{ mail: Mail; tur: "siparis" | "sac" | ""; ekler: BelgeEki[] }> {
  if (!/\.msg$/i.test(f.name)) throw new Error("Yalnız Outlook mail dosyası (.msg) okunur.");
  const [{ msgOku }, { pdfMetni }, XLSX] = await Promise.all([import("@/lib/msg-oku"), import("@/lib/pdf-metin"), import("xlsx")]);
  const mail = msgOku(new Uint8Array(await f.arrayBuffer())), ekler: BelgeEki[] = [];
  for (const e of mail.ekler) {
    try {
      if (/\.pdf$/i.test(e.ad)) ekler.push({ ad: e.ad, metin: await pdfMetni(e.veri) });
      else if (/\.xls[xm]?$/i.test(e.ad)) { const w = XLSX.read(e.veri, { type: "array" }); w.SheetNames.forEach((s) => ekler.push({ ad: e.ad, tablo: XLSX.utils.sheet_to_json(w.Sheets[s], { header: 1 }) as unknown[][] })); }
    } catch (h: any) { throw new Error(`"${e.ad}" eki okunamadı: ${h?.message || h}`); }
  }
  return { mail, tur: mailTuru(mail, ekler), ekler };
}

export default function MaildenAlPage() {
  const [baglam, setBaglam] = useState<Baglam | null>(null);
  const [hata, setHata] = useState("");
  const [kartlar, setKartlar] = useState<Kart[]>([]);
  const [mesgul, setMesgul] = useState("");
  const [uzerinde, setUzerinde] = useState(false);
  const [baglaSonuc, setBaglaSonuc] = useState<string[]>([]);
  const secici = useRef<HTMLInputElement>(null);

  async function yukle() {
    const r = await baglamGetir();
    setHata(r.hata ? "Kayıtlar okunamadı: " + r.hata : "");
    if (r.hata) return null;
    setBaglam(r.veri);
    return r.veri;
  }
  useEffect(() => { void yukle(); }, []);

  async function al(liste: FileList | null) {
    const dosyalar = [...(liste || [])];
    if (!dosyalar.length) return setHata("Mail alınamadı. Maili önce masaüstüne, oradan buraya sürükleyin.");
    setHata(""); setMesgul("oku");
    let b = await yukle();
    if (!b) return setMesgul("");
    const yeni: Kart[] = [];
    for (const f of dosyalar) {
      const on = { dosya: f.name, id: `${f.name}|${f.size}|${Date.now()}`, no: 0 };
      try {
        const { mail, tur, ekler } = await dosyaOku(f);
        const ayni = (k: Kart) => k.mail?.kimlik === mail.kimlik;
        if (yeni.some(ayni) || kartlar.some((k) => ayni(k) && !k.sonuc)) continue;
        if (tur === "sac") { const sac = sacOku(mail, ekler); yeni.push({ ...on, mail, tur, sac }); }
        else if (tur === "siparis") siparisOku(mail, ekler).forEach((s, i) => yeni.push({ ...on, id: on.id + i, no: i, mail, tur, siparis: s }));
        else yeni.push({ ...on, mail, tur });
      } catch (e: any) { yeni.push({ ...on, hata: e?.message || String(e) }); }
    }
    // Önce siparişler: sac siparişi onlara bağlanır.
    yeni.sort((x, y) => (x.tur === "siparis" ? 0 : 1) - (y.tur === "siparis" ? 0 : 1));
    // Kayıtlıysa boş alanları doldurulur; yeniyse ve şüpheli bir şey yoksa kaydedilir; şüphe varsa kart onay bekler.
    for (const k of yeni) {
      if (!k.mail || !b) continue;
      try {
        let r: { ok: boolean; mesaj: string[] } | null = null;
        if (k.siparis) {
          k.sf = siparisFormu(k.siparis, b); k.engel = siparisEngel(k.siparis, k.sf, b);
          const v = kayitliSiparis(k.sf, b);
          if (v.belirsiz) k.engel.push(`${k.sf.is_emri_no} iş emriyle birden çok sipariş kayıtlı; hangisi olduğu anlaşılamadı.`);
          else if (v.o) r = await siparisDoldur(v.o, k.sf, k.siparis, k.mail);
          else if (!k.engel.length) r = await siparisKaydet(k.sf, k.mail);
        } else if (k.sac) {
          k.cf = sacFormu(k.sac, b); k.engel = sacEngel(k.sac, k.cf, b);
          const v = kayitliSac(k.cf, b, k.mail);
          if (v) r = await sacDoldur(v, k.cf, k.mail, b);
          else if (!k.engel.length && !ayniSac(k.cf, b).length) r = await sacKaydet(k.cf, k.mail, b);
        }
        if (r?.ok) { k.sonuc = r.mesaj; b = (await yukle()) || b; } else if (r) k.engel = [...(k.engel || []), ...r.mesaj];
      } catch (e: any) { k.engel = [...(k.engel || []), "Kendiliğinden kaydedilemedi: " + (e?.message || e)]; }
    }
    setKartlar((l) => [...yeni, ...l]); setMesgul("");
    if (secici.current) secici.current.value = "";
  }

  const degis = (id: string, x: Partial<Kart>) => setKartlar((l) => l.map((k) => (k.id === id ? { ...k, ...x } : k)));

  async function kaydet(k: Kart) {
    if (!k.mail || !baglam) return;
    setMesgul(k.id); setHata("");
    try {
      const r = k.sf ? await siparisKaydet(k.sf, k.mail) : await sacKaydet(k.cf!, k.mail, baglam);
      if (!r.ok) return setHata(r.mesaj.join(" "));
      degis(k.id, { sonuc: r.mesaj });
      const b = await yukle();
      // Yeni açılan sipariş, bekleyen kartlardaki sac siparişine kendiliğinden seçilir.
      if (b) setKartlar((l) => l.map((x) => { if (x.sonuc || x.id === k.id || !x.cf || x.cf.siparisId) return x; const o = siparisBul(x.cf.proje_kodu, x.cf.imalat_no, b); return o ? { ...x, cf: { ...x.cf, siparisId: o.id, musteri: o.musteri || x.cf.musteri } } : x; }));
    } catch (e: any) { setHata("Kaydedilemedi: " + (e?.message || e)); } finally { setMesgul(""); }
  }

  const bekleyen = yeniUstte((baglam?.sac || []).filter((s) => !s.customer_order_id && s.proje_kodu), (s) => s.mail_tarihi, (s) => s.imalat_no);

  function siparisKarti(k: Kart) {
    const f = k.sf!, v = baglam ? kayitliSiparis(f, baglam).o : undefined, s = (x: Partial<SiparisFormu>) => degis(k.id, { sf: { ...f, ...x } });
    return (
      <>
        {v && <p role="alert" className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 text-sm">{f.is_emri_no} zaten kayıtlı: {v.musteri} · {v.proje_adi} · {v.adet} adet. Yeniden kaydedilmez.</p>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <Alan ad="İş emri no" zorunlu><input className={kutu} value={f.is_emri_no} onChange={(e) => s({ is_emri_no: e.target.value })} /></Alan>
          <Alan ad="Proje adı" zorunlu><input className={kutu} value={f.proje_adi} onChange={(e) => s({ proje_adi: e.target.value })} /></Alan>
          <Alan ad="Müşteri" zorunlu><select className={kutu} value={f.musteri} onChange={(e) => s({ musteri: e.target.value })}><option value="">Seçiniz</option>{[...new Set([...(baglam?.musteriler || []), k.siparis!.musteriMail, f.musteri].filter(Boolean))].map((m) => <option key={m}>{m}</option>)}</select></Alan>
          <Alan ad="Ürün tipi" zorunlu><select className={kutu} value={f.urun_tipi} onChange={(e) => s({ urun_tipi: e.target.value })}><option value="">Seçiniz</option>{baglam?.urunTipleri.map((m) => <option key={m}>{m}</option>)}</select></Alan>
          <Alan ad="Adet" zorunlu><input className={kutu} type="number" min={1} value={f.adet} onChange={(e) => s({ adet: e.target.value })} /></Alan>
          <Alan ad="Sipariş tarihi"><input className={kutu} type="date" value={f.siparis_tarihi} onChange={(e) => s({ siparis_tarihi: e.target.value })} /></Alan>
          <Alan ad="Termin tarihi"><input className={kutu} type="date" value={f.termin_tarihi} onChange={(e) => s({ termin_tarihi: e.target.value })} /></Alan>
          <div className="grid grid-cols-2 gap-3"><Alan ad="Ülke"><input className={kutu} value={f.ulke} onChange={(e) => s({ ulke: e.target.value })} /></Alan><Alan ad="M / S"><select className={kutu} value={f.ms} onChange={(e) => s({ ms: e.target.value })}><option value="">-</option><option>M</option><option>S</option></select></Alan></div>
          <div className="sm:col-span-2 lg:col-span-4"><Alan ad="Açıklama"><input className={kutu} value={f.aciklama} onChange={(e) => s({ aciklama: e.target.value })} /></Alan></div>
        </div>
        <button type="button" disabled={!!mesgul || !!v} onClick={() => void kaydet(k)} className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">{mesgul === k.id ? "Kaydediliyor..." : "Siparişi Kaydet"}</button>
      </>
    );
  }

  function sacKarti(k: Kart) {
    const f = k.cf!, x = k.sac!, o = baglam?.siparisler.find((y) => y.id === f.siparisId), eski = baglam ? ayniSac(f, baglam) : [], s = (y: Partial<SacFormu>) => degis(k.id, { cf: { ...f, ...y } }), kilo = Object.fromEntries(KG_ALAN.map((a) => [a, sayi(f.kilo[a])])) as Kilolar;
    return (
      <>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="sm:col-span-2"><Alan ad="Bağlanacak sipariş"><select data-siparis className={`${kutu} ${o || f.genel ? "" : "border-amber-500"}`} value={f.genel ? "genel" : f.siparisId} onChange={(e) => { if (e.target.value === "genel") return s({ genel: true, siparisId: "", musteri: ATOLYE, siparis: x.neIcin || f.siparis, ayniKayit: "" }); const y = baglam?.siparisler.find((z) => z.id === e.target.value); s({ siparisId: e.target.value, genel: false, ayniKayit: "", ...(y?.musteri ? { musteri: y.musteri } : {}) }); }}>
            <option value="">Sipariş açılmamış, beklesin</option>
            <option value="genel">Genel kullanım (kendi atölyemiz)</option>
            {yeniUstte(baglam?.siparisler || [], (x) => x.siparis_tarihi, (x) => x.siparis_no).map((y) => <option key={y.id} value={y.id}>{[y.proje_adi, y.is_emri_no, y.musteri, y.siparis_no !== y.is_emri_no && y.siparis_no, `${y.adet} adet`].filter(Boolean).join(" · ")}</option>)}
          </select></Alan></div>
          {!f.genel && <Alan ad="Proje adı" zorunlu={!o}><input className={kutu} value={f.proje_kodu} onChange={(e) => s({ proje_kodu: e.target.value })} /></Alan>}
          <Alan ad="Müşteri"><input className={kutu} value={f.musteri} onChange={(e) => s({ musteri: e.target.value })} /></Alan>
          <div className="sm:col-span-2"><Alan ad={f.genel ? "Ne için" : "Açıklama"} zorunlu={f.genel}><input className={kutu} value={f.siparis} onChange={(e) => s({ siparis: e.target.value })} /></Alan></div>
          {f.genel ? <div className="sm:col-span-2"><Alan ad="Not"><input className={kutu} value={f.notlar} onChange={(e) => s({ notlar: e.target.value })} /></Alan></div> : <><Alan ad="Araç adedi"><input className={kutu} type="number" min={0} value={f.adet} onChange={(e) => s({ adet: e.target.value })} /></Alan>
          <Alan ad="İmalat no"><input className={kutu} value={f.imalat_no} placeholder="26516-26518" onChange={(e) => s({ imalat_no: e.target.value, ayniKayit: "" })} /></Alan></>}
        </div>
        <div className="overflow-x-auto">
          <table data-tf-skip="1" className="text-sm min-w-[24rem]">
            <thead><tr className="text-left text-slate-600"><th className="pr-4 py-1">Malzeme</th><th className="pr-4 py-1">Mailde (kg)</th><th className="py-1 text-right">Excel listesinde</th></tr></thead>
            <tbody>
              {KG_ALAN.filter((a) => f.kilo[a] || x.excelKilo?.[a] || a === "siyah_sac_kg").map((a) => { const e = x.excelKilo?.[a], fark = e !== undefined && Math.abs(e - kilo[a]) > Math.max(2, e * 0.005); return <tr key={a} className="border-t border-slate-100"><td className="pr-4 py-1">{KG_ADI[a]}</td><td className="pr-4 py-1"><input aria-label={KG_ADI[a] + " kg"} inputMode="decimal" className={`${kutu} w-28`} value={f.kilo[a]} onChange={(z) => s({ kilo: { ...f.kilo, [a]: z.target.value } })} /></td><td className={`py-1 text-right ${fark ? "text-red-700 font-bold" : "text-emerald-700"}`}>{e === undefined ? "-" : `${kgYaz(e)} ${fark ? "farklı" : "✓"}`}</td></tr>; })}
              <tr className="border-t border-slate-300 font-bold"><td className="py-1">Toplam</td><td className="py-1" data-toplam>{kgYaz(kiloToplam(kilo))}</td><td className="py-1 text-right">{x.excelKilo ? `${kgYaz(kiloToplam(x.excelKilo))} (${x.parca} parça)` : "-"}</td></tr>
            </tbody>
          </table>
        </div>
        {!!eski.length && <div className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 text-sm"><p>{f.genel ? "Bu işe" : "Bu imalat numarasıyla"} kayıtlı sac siparişi var: {eski.map((y) => `${y.mail_tarihi ? gunAy(y.mail_tarihi) : "-"}, ${kgYaz(Number(y.toplam_kg || 0))} kg`).join(" · ")}</p>{([["yerine", "Güncel liste, eskisinin yerine yaz"], ["ayri", "Ayrı sipariş, ikisi de kalsın"]] as const).map(([a, ad]) => <label key={a} className="mr-4 inline-flex gap-1.5 items-center"><input type="radio" name={"ayni" + k.id} checked={f.ayniKayit === a} onChange={() => s({ ayniKayit: a })} />{ad}</label>)}</div>}
        {o && <label className="flex gap-2 items-start text-sm"><input type="checkbox" className="mt-1" checked={f.projeSiparisi} onChange={(e) => s({ projeSiparisi: e.target.checked })} /><span>Proje siparişini de bu kilolarla aç ve araçları &quot;Beklemede&quot; olarak hazırla. Proje siparişi varsa yeniden açılmaz.</span></label>}
        <button type="button" disabled={!!mesgul} onClick={() => void kaydet(k)} className="bg-blue-600 text-white rounded-lg px-4 py-2 text-sm font-semibold disabled:opacity-50">{mesgul === k.id ? "Kaydediliyor..." : f.genel ? "Genel Kullanıma Kaydet" : o ? "Kaydet ve Siparişe Bağla" : "Kaydet, Siparişi Beklesin"}</button>
      </>
    );
  }

  return (
    <main className="min-h-screen bg-slate-100 flex text-slate-900">
      <Sidebar />
      <section className="flex-1 min-w-0 p-4 space-y-4">
        <div>
          <h1 className="text-2xl font-bold">Mailden Al</h1>
          <p className="text-slate-600 text-sm">Satışın iş emri mailinden sipariş açılır, kesime giden sac siparişi maili o siparişe bağlanır. İş emri olmayan atölye siparişi Genel kullanım'a yazılır. Kayıtlı siparişin boş alanları doldurulur. Şüpheli bir şey varsa kaydetmeden önce size sorar.</p>
        </div>
        <div data-birak onDragOver={(e) => { e.preventDefault(); setUzerinde(true); }} onDragLeave={() => setUzerinde(false)} onDrop={(e) => { e.preventDefault(); setUzerinde(false); void al(e.dataTransfer.files); }} className={`rounded-2xl border-2 border-dashed p-6 text-center ${uzerinde ? "border-blue-600 bg-blue-50" : "border-slate-300 bg-white"}`}>
          <p className="font-semibold">{mesgul === "oku" ? "Mail okunuyor..." : "Maili Outlook'tan buraya sürükleyin"}</p>
          <p className="text-sm text-slate-600 mt-1">Birden fazla mail bırakabilirsiniz.</p>
          <button type="button" disabled={!!mesgul} onClick={() => secici.current?.click()} className="mt-3 border border-slate-300 bg-white rounded-lg px-4 py-1.5 text-sm font-semibold">Mail dosyası seç</button>
          <input ref={secici} type="file" multiple accept=".msg" className="hidden" onChange={(e) => void al(e.target.files)} />
        </div>
        {hata && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 text-red-900 p-3 text-sm">{hata}</p>}

        {kartlar.map((k) => (
          <article key={k.id} data-kart={k.tur || "yok"} className={`bg-white border rounded-2xl p-4 space-y-3 ${k.sonuc ? "border-emerald-300" : "border-slate-200"}`}>
            <div className="flex flex-wrap gap-2 items-start">
              <div className="mr-auto min-w-0">
                <h2 className="font-bold">{k.tur === "siparis" ? `Müşteri siparişi: ${k.sf!.proje_adi || k.sf!.is_emri_no}` : k.tur === "sac" ? k.cf?.genel ? `Genel kullanım: ${k.cf.siparis}` : `Sac siparişi: ${k.cf?.proje_kodu || k.cf?.imalat_no || k.cf?.siparis || k.dosya}` : k.dosya}</h2>
                {k.mail && <p className="text-xs text-slate-600 break-words">{k.mail.konu} · {k.mail.gonderen} · {k.mail.tarih ? gunAy(k.mail.tarih) : ""}</p>}
              </div>
              <button type="button" onClick={() => setKartlar((l) => l.filter((x) => x.id !== k.id))} className="border border-slate-300 rounded-md px-3 py-1 text-sm font-semibold">{k.sonuc ? "Kapat" : "Vazgeç"}</button>
            </div>
            {k.hata && <p role="alert" className="rounded-lg bg-red-50 border border-red-200 text-red-900 px-3 py-2 text-sm">{k.hata}</p>}
            {k.mail && !k.tur && <p className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 text-sm">Bu mailde iş emri de sac siparişi de bulunamadı.</p>}
            {k.sonuc && !!k.siparis?.bilgi.length && <p className="text-sm text-amber-800">{k.siparis.bilgi.join(" ")}</p>}
            {k.sonuc ? <ul role="status" className="rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 px-3 py-2 text-sm">{k.sonuc.map((x) => <li key={x}>{x}</li>)}</ul> : (
              <>
                {!!k.engel?.length && <ul data-uyari className="rounded-lg bg-amber-50 border border-amber-300 text-amber-900 px-3 py-2 text-sm list-disc pl-7">{k.engel!.map((u) => <li key={u}>{u}</li>)}</ul>}
                {k.sf ? siparisKarti(k) : k.cf ? sacKarti(k) : null}
              </>
            )}
            {k.mail && <details className="text-sm"><summary className="cursor-pointer text-slate-600">Maili göster</summary><pre className="mt-2 whitespace-pre-wrap font-sans bg-slate-50 rounded-lg p-3 max-h-72 overflow-auto">{k.mail.metin.replace(/\n\s*\n\s*\n+/g, "\n\n").trim()}{"\n\nEkler: " + (k.mail.ekler.filter((e) => !e.gomulu).map((e) => e.ad).join(", ") || "yok")}</pre></details>}
          </article>
        ))}

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <h2 className="font-bold">Siparişi bekleyen sac siparişleri ({bekleyen.length})</h2>
          {!bekleyen.length && <p className="text-sm text-slate-600 mt-1">Bekleyen yok.</p>}
          {!!baglaSonuc.length && <ul role="status" className="text-sm text-emerald-800 mt-1">{baglaSonuc.map((x) => <li key={x}>{x}</li>)}</ul>}
          <ul className="divide-y divide-slate-100">
            {bekleyen.map((s) => { const o = siparisBul(s.proje_kodu || "", s.imalat_no || "", baglam!); return (
              <li key={s.id} className="py-2 flex flex-wrap gap-2 items-center text-sm"><b>{s.proje_kodu}</b><span>{s.siparis}</span><span className="text-slate-600">{s.imalat_no || "imalat no yok"} · {kgYaz(Number(s.toplam_kg || 0))} kg · {s.mail_tarihi ? gunAy(s.mail_tarihi) : ""}</span>
                {o ? <button type="button" disabled={!!mesgul} onClick={async () => { setMesgul(s.id); setBaglaSonuc(await sacBagla(s, o, true)); await yukle(); setMesgul(""); }} className="ml-auto bg-blue-600 text-white rounded-md px-3 py-1 font-semibold">Siparişe Bağla</button> : <span className="ml-auto text-amber-800">Sipariş açılınca bağlanır</span>}</li>
            ); })}
          </ul>
        </div>
      </section>
    </main>
  );
}
