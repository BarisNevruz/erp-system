"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Sidebar from "@/components/Sidebar";
import AnaSayfaSekmeleri from "@/components/AnaSayfaSekmeleri";
import { KAYITLAR, SAYFALAR, sayfaBul, type KilavuzSayfa } from "@/lib/kilavuz/sayfalar";
import { ORNEK_EXCEL, SENARYOLAR, SORUNLAR, SOZLUK, YENILIKLER } from "@/lib/kilavuz/yardim";
import { GORSELLER } from "@/lib/kilavuz/gorseller";
import { ROLLER } from "@/lib/roller";
import { VARSAYILAN_YETKILER, YETKI_LISTESI } from "@/lib/yetki";
import VeriHaritasi from "./VeriHaritasi";
import Alistirma from "./Alistirma";

const BOLUMLER = [
  ["baslangic", "🚀 Başlangıç"],
  ["sayfalar", "📑 Sayfa sayfa anlatım"],
  ["harita", "🗺️ Veri haritası"],
  ["alistirma", "🎯 Alıştırma"],
  ["senaryolar", "✅ Deneme senaryoları"],
  ["sorunlar", "🛟 Sorun çözme"],
  ["sozluk", "📚 Sözlük"],
  ["yenilikler", "🆕 Yenilikler"],
] as const;
type Bolum = (typeof BOLUMLER)[number][0];
const kart = "bg-white border border-slate-200 rounded-xl p-4";
const kucuk = (s: string) => s.toLocaleLowerCase("tr-TR");
const trTarih = (t: string) => t.split("-").reverse().join(".");
const kimler = (y?: string) => (y ? ROLLER.filter((r) => VARSAYILAN_YETKILER[r].includes(y)).join(", ") : "");

export default function KullanimPage() {
  const [bolum, setBolum] = useState<Bolum>("baslangic");
  const [sayfa, setSayfa] = useState("veri-girisi--musteri-siparisi");
  const [ara, setAra] = useState("");
  const [hepsi, setHepsi] = useState(false);

  // Adres: /kullanim#bolum ya da /kullanim#sayfa-id ("❓ Nasıl kullanılır?" bağlantıları)
  useEffect(() => {
    const oku = () => {
      const h = decodeURIComponent(window.location.hash.slice(1));
      if (sayfaBul(h)) {
        setSayfa(h);
        setBolum("sayfalar");
      } else if (BOLUMLER.some(([k]) => k === h)) setBolum(h as Bolum);
    };
    oku();
    window.addEventListener("hashchange", oku);
    return () => window.removeEventListener("hashchange", oku);
  }, []);
  const git = (h: string) => {
    setAra("");
    if (window.location.hash === "#" + h) window.dispatchEvent(new Event("hashchange"));
    else window.location.hash = h;
    window.scrollTo({ top: 0 });
  };

  useEffect(() => {
    if (!hepsi) return;
    // Görseller yüklendikten sonra yazdır.
    const t = setTimeout(() => {
      window.print();
      setHepsi(false);
    }, 1200);
    return () => clearTimeout(t);
  }, [hepsi]);

  const q = kucuk(ara.trim());
  const sonuc = useMemo(() => {
    if (q.length < 2) return null;
    const v = (x: unknown) => kucuk(JSON.stringify(x)).includes(q);
    return {
      sayfa: SAYFALAR.filter((s) => v([s.ad, s.bolum, s.ozet, s.adim, s.alan, s.dikkat, s.etki?.map((e) => e[1])])),
      sorun: SORUNLAR.filter(v),
      sozluk: SOZLUK.filter(v),
    };
  }, [q]);

  const Icerik = ({ b }: { b: Bolum }) => (
    <>
      {b === "baslangic" && <Baslangic git={git} />}
      {b === "sayfalar" && (hepsi ? <div className="space-y-4">{SAYFALAR.map((s) => <SayfaAnlatim key={s.id} s={s} ac={git} />)}</div> : <Sayfalar secili={sayfa} ac={git} />)}
      {b === "harita" && <VeriHaritasi ac={git} />}
      {b === "senaryolar" && <Senaryolar hepsi={hepsi} />}
      {b === "sorunlar" && <Sorunlar l={SORUNLAR} />}
      {b === "sozluk" && <Sozluk l={SOZLUK} />}
      {b === "yenilikler" && <Yenilikler ac={git} />}
    </>
  );

  return (
    <main className="min-h-screen bg-slate-100 flex text-slate-900">
      <Sidebar />
      <section className="flex-1 min-w-0 p-4 md:p-6">
        <AnaSayfaSekmeleri />
        <div className="flex flex-wrap items-center gap-2 mb-2">
          <h1 className="text-xl font-bold">Program Kullanımı</h1>
          <span className="text-sm text-slate-600">Son güncelleme: {trTarih(YENILIKLER[0][0])}</span>
          <span data-tf-noprint="1" className="ml-auto flex flex-wrap gap-2">
            <input id="kilavuz-ara" value={ara} onChange={(e) => setAra(e.target.value)} placeholder="Kılavuzda ara: termin, tatil, satın alma..." className="border border-slate-300 bg-white rounded-md px-3 py-1 text-sm w-72 max-w-full" />
            <button type="button" data-yaz="disa_aktar" onClick={() => setHepsi(true)} className="bg-rose-600 text-white rounded-md px-3 py-1 text-sm font-semibold">Tüm kılavuzu PDF al</button>
          </span>
        </div>
        <nav aria-label="Kılavuz bölümleri" data-tf-noprint="1" className="flex flex-wrap gap-1 mb-3">
          {BOLUMLER.map(([k, ad]) => (
            <a key={k} href={"#" + k} onClick={(e) => { e.preventDefault(); git(k); }} aria-current={bolum === k && !sonuc ? "page" : undefined} className={`keep-size px-2.5 py-1 text-sm rounded-md border ${bolum === k && !sonuc ? "bg-blue-600 border-blue-600 text-white" : "bg-white border-slate-300 text-slate-800 hover:bg-slate-50"}`}>{ad}</a>
          ))}
        </nav>

        {hepsi ? (
          <div className="space-y-6">{BOLUMLER.filter(([k]) => k !== "alistirma").map(([k, ad]) => <div key={k}><h2 className="text-xl font-bold mb-2">{ad}</h2>{Icerik({ b: k })}</div>)}</div>
        ) : sonuc ? (
          <div className="space-y-3">
            {!sonuc.sayfa.length && !sonuc.sorun.length && !sonuc.sozluk.length && <p className={kart}>&quot;{ara}&quot; için sonuç yok. Daha kısa bir kelime deneyin.</p>}
            {sonuc.sayfa.length > 0 && (
              <div className={kart}><h2 className="font-bold mb-1">Sayfalar</h2><ul className="space-y-1 text-sm">{sonuc.sayfa.map((s) => <li key={s.id}><button type="button" onClick={() => git(s.id)} className="text-blue-700 underline font-semibold text-left">{s.simge} {s.bolum} &gt; {s.ad}</button> <span className="text-slate-600">{s.ozet}</span></li>)}</ul></div>
            )}
            {sonuc.sorun.length > 0 && <Sorunlar l={sonuc.sorun} />}
            {sonuc.sozluk.length > 0 && <Sozluk l={sonuc.sozluk} />}
          </div>
        ) : (
          Icerik({ b: bolum })
        )}
        {/* Alıştırma başka bölüme geçilince silinmesin diye gizlenir */}
        <div hidden={bolum !== "alistirma" || !!sonuc || hepsi}><Alistirma ac={git} /></div>
      </section>
    </main>
  );
}

const YOL: [string, string, string, string, string][] = [
  ["Müşteri siparişi", "Ne istendi?", "veri-girisi--musteri-siparisi", "#dbeafe", "#2563eb"],
  ["Proje siparişi", "Kim çizdi, kim kesecek?", "veri-girisi--proje-siparisi", "#e0e7ff", "#4f46e5"],
  ["Satın alma", "Malzeme geldi mi?", "kayitlar--siparis-akisi", "#ffedd5", "#ea580c"],
  ["Üretim", "Hangi aşamada?", "uretim--takip", "#fef9c3", "#ca8a04"],
  ["Sevk", "13. aşama bitti", "veri-girisi--uretim-asamalari", "#dcfce7", "#16a34a"],
];

function Baslangic({ git }: { git: (h: string) => void }) {
  return (
    <div className="space-y-3">
      <section className={kart}>
        <h2 className="text-lg font-bold">Programın tek bir ana yolu vardır</h2>
        <p className="text-sm mt-1">Her sipariş soldan sağa ilerler. Proje siparişi girilmeden üretim başlamaz. Kutuya basınca nasıl yapıldığı açılır.</p>
        <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 mt-3">
          {YOL.map(([ad, soru, id, z, k], i) => (
            <button key={ad} type="button" onClick={() => git(id)} style={{ background: z, borderColor: k, color: "#0f172a" }} className="border-2 rounded-xl p-3 text-left">
              <span className="block text-2xl font-bold" style={{ color: k }}>{i + 1}</span>
              <span className="block font-bold">{ad}{i < 4 ? " →" : ""}</span>
              <span className="block text-sm">{soru}</span>
            </button>
          ))}
        </div>
      </section>
      <div className="grid lg:grid-cols-2 gap-3">
        <section className={kart}>
          <h2 className="text-lg font-bold">Soldaki menü ne işe yarar?</h2>
          <ul className="mt-2 space-y-1.5 text-sm">
            {[
              ["🏠 Ana Sayfa", "Bakılır. Fabrikanın özeti."],
              ["✍️ Veri Girişi", "Yazılır. Yeni sipariş, proje, karar, faaliyet, aşama ve Excel."],
              ["📁 Kayıtlar", "Bulunur ve düzeltilir. Girilenlerin listesi."],
              ["🏭 Üretim", "Takip edilir. Araçların durumu, planı, personel saatleri."],
              ["🔩 Araçlar", "Mühendislik hesapları. Kayıtları etkilemez."],
              ["⚙️ Ayarlar", "Bir kez doldurulur. Müşteri, personel, tedarikçi, mail, tatil listeleri."],
              ["🕘 Değişiklik Geçmişi", "Kim neyi değiştirdi? Yalnız Yönetici görür."],
            ].map(([a, b]) => <li key={a} className="flex gap-2"><b className="whitespace-nowrap w-44 shrink-0">{a}</b><span>{b}</span></li>)}
          </ul>
        </section>
        <section className={kart}>
          <h2 className="text-lg font-bold">Bilmeniz gereken beş şey</h2>
          <ol className="list-decimal pl-5 mt-2 space-y-1.5 text-sm">
            <li>Bir bilgi tek yerde yazılır, diğer sayfalar oradan okur. Yanlışsa yazıldığı yerde düzeltin.</li>
            <li>Listede olmayan müşteri, kişi veya firma önce Ayarlar&apos;a eklenir.</li>
            <li>Tablo başlığının altındaki kutulara yazınca liste kısalır. Kayıt silinmez, yalnız gizlenir.</li>
            <li>Sil düğmesi geri alınamaz. Emin değilseniz pasif yapın.</li>
            <li>Takılırsanız sayfanın üstündeki &quot;❓ Nasıl kullanılır?&quot; yazısına basın.</li>
          </ol>
          <button type="button" onClick={() => git("alistirma")} className="mt-3 bg-blue-600 text-white rounded-md px-3 py-1.5 text-sm font-semibold">Alıştırma ile başla</button>
        </section>
      </div>
      <section className={kart}>
        <h2 className="text-lg font-bold">Hangi iş için nereye gideyim?</h2>
        <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-x-4 gap-y-1 mt-2 text-sm">
          {[
            ["Yeni sipariş geldi", "veri-girisi--musteri-siparisi"],
            ["Proje çizildi, kesime verildi", "veri-girisi--proje-siparisi"],
            ["Malzemeler geldi", "kayitlar--siparis-akisi"],
            ["Aracın üretimi başlayacak", "uretim--takip"],
            ["Aracın bir aşaması bitti", "veri-girisi--uretim-asamalari"],
            ["Bugün kim kaç saat çalıştı", "uretim--kapasite"],
            ["Toplantıda karar alındı", "veri-girisi--toplanti-karari"],
            ["Bugün yapılan işleri yazacağım", "veri-girisi--gunluk-faaliyet"],
            ["Hangi iş gecikti", "dashboard"],
            ["Elimde Excel dosyası var", "veri-girisi--excel-aktarimi"],
            ["Yeni personel başladı", "settings--personeller"],
            ["Yılın tatillerini gireceğim", "settings--tatiller"],
          ].map(([a, id]) => <p key={a} className="border-b border-slate-100 py-1">{a}: <button type="button" onClick={() => git(id)} className="text-blue-700 underline">{sayfaBul(id)!.ad}</button></p>)}
        </div>
      </section>
      <section className={kart}>
        <h2 className="text-lg font-bold">Kim ne yapabilir?</h2>
        <div className="overflow-x-auto mt-2">
          <table data-tf-skip="1" className="w-full text-sm">
            <thead className="bg-slate-50"><tr><th className="text-left px-2 py-1">İş</th>{ROLLER.map((r) => <th key={r} className="px-2 py-1">{r}</th>)}</tr></thead>
            <tbody>{YETKI_LISTESI.map((y) => <tr key={y.anahtar} className="border-t border-slate-100"><td className="px-2 py-1">{y.ad}</td>{ROLLER.map((r) => <td key={r} className="px-2 py-1 text-center">{VARSAYILAN_YETKILER[r].includes(y.anahtar) ? "✓" : "-"}</td>)}</tr>)}</tbody>
          </table>
        </div>
        <p className="text-sm text-slate-600 mt-2">Bunlar rollerin standart yetkileridir. Yönetici, kişiye özel ekleme ve çıkarma yapabilir.</p>
      </section>
    </div>
  );
}

function Sayfalar({ secili, ac }: { secili: string; ac: (id: string) => void }) {
  const i = SAYFALAR.findIndex((s) => s.id === secili);
  const s = SAYFALAR[i];
  return (
    <div className="grid lg:grid-cols-[230px_minmax(0,1fr)] gap-3 items-start">
      <nav aria-label="Sayfa listesi" data-tf-noprint="1" className={`${kart} !p-2 text-sm lg:sticky lg:top-2 lg:max-h-[94vh] overflow-y-auto`}>
        <select id="kilavuz-sayfa" aria-label="Sayfa seçin" value={secili} onChange={(e) => ac(e.target.value)} className="lg:hidden w-full border border-slate-300 rounded-md px-2 py-1 bg-white">
          {SAYFALAR.map((x) => <option key={x.id} value={x.id}>{x.bolum} &gt; {x.ad}</option>)}
        </select>
        <div className="hidden lg:block">
          {[...new Set(SAYFALAR.map((x) => x.bolum))].map((b) => (
            <details key={b + (s.bolum === b ? "1" : "0")} open={s.bolum === b}>
              <summary className="cursor-pointer font-bold px-2 py-1">{b}</summary>
              {SAYFALAR.filter((x) => x.bolum === b).map((x) => <button key={x.id} type="button" onClick={() => ac(x.id)} aria-current={x.id === secili ? "page" : undefined} className={`keep-size block w-full text-left rounded-md px-3 py-1 ${x.id === secili ? "bg-blue-50 text-blue-800 font-semibold" : "hover:bg-slate-50"}`}>{x.simge} {x.ad}</button>)}
            </details>
          ))}
        </div>
      </nav>
      <div>
        <SayfaAnlatim s={s} ac={ac} />
        <div data-tf-noprint="1" className="flex justify-between mt-3 text-sm">
          {i > 0 ? <button type="button" onClick={() => ac(SAYFALAR[i - 1].id)} className="text-blue-700 underline">← {SAYFALAR[i - 1].ad}</button> : <span />}
          {i < SAYFALAR.length - 1 && <button type="button" onClick={() => ac(SAYFALAR[i + 1].id)} className="text-blue-700 underline">{SAYFALAR[i + 1].ad} →</button>}
        </div>
      </div>
    </div>
  );
}

function SayfaAnlatim({ s, ac }: { s: KilavuzSayfa; ac: (id: string) => void }) {
  const gorsel = GORSELLER[s.id];
  return (
    <article className={`${kart} space-y-4 text-sm`}>
      <header>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 className="text-lg font-bold">{s.simge} {s.bolum} &gt; {s.ad}</h2>
          {s.id !== "kullanim" && <Link href={s.yol} data-tf-noprint="1" className="border border-blue-600 text-blue-700 rounded-md px-2 py-0.5">Sayfayı aç</Link>}
        </div>
        <p className="mt-1 text-base">{s.ozet}</p>
        {s.yetki && <p className="text-slate-600 mt-1">Değişiklik yapabilenler: {kimler(s.yetki)}</p>}
      </header>

      {gorsel && (
        <figure>
          <a href={gorsel} target="_blank" rel="noreferrer" title="Büyük görmek için basın">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={gorsel} alt={`${s.ad} ekranı, numaralı açıklamalar altta`} loading={"lazy"} className="w-full max-w-4xl border border-slate-300 rounded-lg" />
          </a>
          <figcaption className="text-slate-600 text-xs mt-1">Görüntüdeki bilgiler örnektir.</figcaption>
        </figure>
      )}
      {s.isaret && gorsel && (
        <ol className="grid md:grid-cols-2 gap-x-6 gap-y-1.5">
          {s.isaret.map(([, m], i) => <li key={i} className="flex gap-2"><span className="shrink-0 w-6 h-6 rounded-full bg-red-600 text-white font-bold grid place-items-center text-xs">{i + 1}</span><span>{m}</span></li>)}
        </ol>
      )}

      <section>
        <h3 className="font-bold text-base">Adım adım</h3>
        <ol className="list-decimal pl-5 mt-1 space-y-1">{s.adim.map((a) => <li key={a}>{a}</li>)}</ol>
      </section>

      {s.alan && (
        <section>
          <h3 className="font-bold text-base">{s.id === "veri-girisi--excel-aktarimi" ? "Hangi dosya nereye gider" : "Kutular ve etkileri"}</h3>
          <div className="overflow-x-auto mt-1">
            <table data-tf-skip="1" className="w-full">
              <thead className="bg-slate-50 text-slate-700"><tr>{["Kutu", "Ne yazılır", "Neyi etkiler"].map((h) => <th key={h} className="text-left px-2 py-1">{h}</th>)}</tr></thead>
              <tbody>{s.alan.map(([ad, z, ne, e]) => <tr key={ad} className="border-t border-slate-100 align-top"><td className="px-2 py-1 font-semibold">{ad}{z && <span className="text-red-700"> *</span>}</td><td className="px-2 py-1">{ne}</td><td className="px-2 py-1">{e}</td></tr>)}</tbody>
            </table>
          </div>
          {s.alan.some((a) => a[1]) && <p className="text-slate-600 mt-1"><span className="text-red-700">*</span> Doldurulması zorunludur.</p>}
        </section>
      )}

      {(s.yazar || s.okur) && (
        <section className="grid md:grid-cols-2 gap-3">
          {s.yazar && <div className="border border-amber-300 bg-amber-50 text-amber-950 rounded-lg p-3"><b>Nereye kaydeder</b><ul className="list-disc pl-5">{s.yazar.map((k) => <li key={k}>{KAYITLAR[k]}</li>)}</ul></div>}
          {s.okur && <div className="border border-blue-300 bg-blue-50 text-blue-950 rounded-lg p-3"><b>Bilgiyi nereden alır</b><ul className="list-disc pl-5">{s.okur.map((k) => <li key={k}>{KAYITLAR[k]}</li>)}</ul></div>}
        </section>
      )}
      {s.etki && (
        <section>
          <h3 className="font-bold text-base">Kaydedince neresi değişir</h3>
          <ul className="mt-1 space-y-1">{s.etki.map(([id, ne]) => <li key={id} className="flex flex-wrap gap-x-2"><button type="button" onClick={() => ac(id)} className="text-blue-700 underline font-semibold">{sayfaBul(id)!.bolum} &gt; {sayfaBul(id)!.ad}</button><span>{ne}</span></li>)}</ul>
        </section>
      )}
      {s.dikkat && <section className="border border-orange-300 bg-orange-50 text-orange-950 rounded-lg p-3"><b>Dikkat</b><ul className="list-disc pl-5 mt-1 space-y-1">{s.dikkat.map((d) => <li key={d}>{d}</li>)}</ul></section>}
    </article>
  );
}

function Senaryolar({ hepsi }: { hepsi: boolean }) {
  const [isaret, setIsaret] = useState<Record<string, boolean>>({});
  const [deneme, setDeneme] = useState(false);
  useEffect(() => {
    setDeneme("__TOHUM" in window);
    try {
      setIsaret(JSON.parse(localStorage.getItem("erp-kilavuz-senaryo") || "{}"));
    } catch {
      /* saklanan işaret yok */
    }
  }, []);
  const yaz = (y: Record<string, boolean>) => {
    setIsaret(y);
    try {
      localStorage.setItem("erp-kilavuz-senaryo", JSON.stringify(y));
    } catch {
      /* tarayıcı saklamaya izin vermiyor */
    }
  };
  async function ornekExcel() {
    const X = await import("xlsx");
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(ORNEK_EXCEL), "İmalat Takip");
    X.writeFile(wb, "ornek-imalat-takip.xlsx");
  }
  return (
    <div className="space-y-3">
      <div className={`border rounded-xl p-3 text-sm ${deneme ? "bg-emerald-50 border-emerald-300 text-emerald-950" : "bg-orange-50 border-orange-300 text-orange-950"}`}>
        {deneme ? "Deneme sürümündesiniz. Bu senaryoları rahatça uygulayın, canlı kayıtlar etkilenmez." : "Bu senaryolar programın gerçek sayfalarında yapılır ve gerçek kayda yazar. Adların başına ORNEK yazın, bitince temizlik adımlarını uygulayın. Kayda dokunmadan denemek için Alıştırma bölümünü kullanın."}
      </div>
      {SENARYOLAR.map((s, n) => {
        const yap = s.adimlar.filter((_, i) => isaret[s.id + i]).length;
        return (
          <details key={s.id} open={hepsi || n === 0} className={kart}>
            <summary className="cursor-pointer"><b className="text-base">{s.ad}</b> <span className="text-sm text-slate-600">{s.amac} ({yap}/{s.adimlar.length} adım)</span></summary>
            {s.id === "excel" && <button type="button" onClick={ornekExcel} className="mt-2 bg-emerald-600 text-white rounded-md px-3 py-1 text-sm font-semibold">Örnek Excel&apos;i indir</button>}
            <div className="overflow-x-auto">
              <table data-tf-skip="1" className="w-full text-sm mt-2">
                <thead className="bg-slate-50"><tr>{["", "Ne yapın", "Ne görmelisiniz", ""].map((h, i) => <th key={i} className="text-left px-2 py-1">{h}</th>)}</tr></thead>
                <tbody>
                  {s.adimlar.map(([a, b, p], i) => (
                    <tr key={i} className={`border-t border-slate-100 align-top ${isaret[s.id + i] ? "bg-emerald-50" : ""}`}>
                      <td className="px-2 py-1.5"><label className="flex gap-1.5 font-semibold"><input type="checkbox" checked={!!isaret[s.id + i]} onChange={(e) => yaz({ ...isaret, [s.id + i]: e.target.checked })} />{i + 1}</label></td>
                      <td className="px-2 py-1.5">{a}</td>
                      <td className="px-2 py-1.5">{b}</td>
                      <td className="px-2 py-1.5 whitespace-nowrap">{p && <Link href={sayfaBul(p)!.yol} data-tf-noprint="1" className="text-blue-700 underline">Sayfayı aç</Link>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {s.temizlik && <div className="mt-2 text-sm"><b>Bitince temizlik</b><ol className="list-decimal pl-5">{s.temizlik.map((t) => <li key={t}>{t}</li>)}</ol></div>}
            <button type="button" data-tf-noprint="1" onClick={() => yaz(Object.fromEntries(Object.entries(isaret).filter(([k]) => !k.startsWith(s.id))))} className="mt-2 text-sm underline text-slate-600">İşaretleri temizle</button>
          </details>
        );
      })}
    </div>
  );
}

function Sorunlar({ l }: { l: [string, string, string][] }) {
  return (
    <section className={kart}>
      <h2 className="text-lg font-bold">Ekranda bunu görürsem</h2>
      <div className="overflow-x-auto mt-2">
        <table data-tf-skip="1" className="w-full text-sm">
          <thead className="bg-slate-50"><tr>{["Mesaj veya durum", "Anlamı", "Ne yapmalı"].map((h) => <th key={h} className="text-left px-2 py-1">{h}</th>)}</tr></thead>
          <tbody>{l.map(([a, b, c]) => <tr key={a} className="border-t border-slate-100 align-top"><td className="px-2 py-1.5 font-semibold">{a}</td><td className="px-2 py-1.5">{b}</td><td className="px-2 py-1.5">{c}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}

function Sozluk({ l }: { l: [string, string][] }) {
  return <section className={kart}><h2 className="text-lg font-bold">Sözlük</h2><dl className="mt-2 text-sm grid md:grid-cols-2 gap-x-6">{l.map(([a, b]) => <div key={a} className="border-t border-slate-100 py-1.5"><dt className="font-bold">{a}</dt><dd>{b}</dd></div>)}</dl></section>;
}

function Yenilikler({ ac }: { ac: (id: string) => void }) {
  return (
    <div className="space-y-3">
      {YENILIKLER.map(([t, ad, l, p]) => (
        <section key={t + ad} className={`${kart} text-sm`}>
          <h2 className="font-bold text-base">{trTarih(t)} · {ad}</h2>
          <ul className="list-disc pl-5 mt-1">{l.map((x) => <li key={x}>{x}</li>)}</ul>
          <p className="mt-2">İlgili anlatımlar: {p.map((id, i) => <span key={id}>{i > 0 && ", "}<button type="button" onClick={() => ac(id)} className="text-blue-700 underline">{sayfaBul(id)!.ad}</button></span>)}</p>
        </section>
      ))}
    </div>
  );
}
