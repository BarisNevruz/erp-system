"use client";
import { useState } from "react";
import { ASAMALAR, sonrakiDurum, type AsamaDurum } from "@/lib/asama";
import { imalatNoSerisi } from "@/lib/uretime-al";
import { projeGun } from "@/lib/proje-siparis";
import { MESAI_SINIRI } from "@/lib/mesai";
import { gunTuru, GUN_ADI, HAZIR_TATILLER, tatilHaritasi } from "@/lib/takvim";
import { sayfaBul } from "@/lib/kilavuz/sayfalar";

// Hesap kuralları programın kendi dosyalarından gelir: kural değişirse alıştırma da kendiliğinden değişir.
// Hiçbir şey kaydedilmez, veriler yalnız bu bileşenin içindedir.
const TATIL = tatilHaritasi(Object.values(HAZIR_TATILLER).flat().map(([tarih, aciklama, y]) => ({ id: tarih, tarih, aciklama, yarim_gun: !!y })));
const BAS = {
  adim: 0,
  s: { no: "990001", musteri: "ORNEK MÜŞTERİ", proje: "ORNEK PROJE", adet: "2", kg: "1000" },
  p: { kisi: "", bas: "2026-12-14", bit: "2026-12-18" },
  alindi: false,
  uretimde: false,
  asama: {} as Record<string, AsamaDurum>,
  mesai: [] as { tarih: string; saat: number }[],
};
const ADIM = ["Müşteri siparişi", "Proje siparişi", "Satın alma", "Üretime al", "Aşamalar", "Tatil mesaisi"];

export default function Alistirma({ ac }: { ac: (id: string) => void }) {
  const [d, setD] = useState(BAS);
  const [mesaj, setMesaj] = useState<{ iyi: boolean; m: string } | null>(null);
  const [degisen, setDegisen] = useState<[string, string][]>([]);
  const [gun, setGun] = useState("2027-01-01");
  const [saat, setSaat] = useState("8");
  const adet = Math.max(0, Math.floor(Number(d.s.adet) || 0));
  const nolar = d.adim >= 2 ? imalatNoSerisi(d.s.no, adet) || [] : [];
  const kapali = ASAMALAR.filter((a) => (d.asama[a] || "Bekliyor") !== "Bekliyor").length;
  const yuzde = Math.round((kapali / ASAMALAR.length) * 100);
  const durum = !d.uretimde ? "Beklemede" : yuzde >= 100 ? "Tamamlandı" : yuzde > 0 ? "Devam Ediyor" : "Üretime Alındı";
  /** Tek kişinin günleri: aynı güne girilenler toplanır, sınırı aşan kısım mesaidir. */
  const mesaiBul = (l: { tarih: string; saat: number }[]) => [...new Set(l.map((m) => m.tarih))].reduce((t, g) => t + Math.max(0, l.filter((m) => m.tarih === g).reduce((n, m) => n + m.saat, 0) - MESAI_SINIRI[gunTuru(g, TATIL)]), 0);
  const mesaiToplam = mesaiBul(d.mesai);
  const git = (yeni: Partial<typeof BAS>, m: string, l: [string, string][]) => {
    setD({ ...d, ...yeni });
    setMesaj({ iyi: true, m });
    setDegisen(l);
  };
  const dur = (m: string) => setMesaj({ iyi: false, m });
  const akis = d.adim === 0 ? "-" : d.adim === 1 ? "Proje siparişi bekliyor" : !d.uretimde ? (d.alindi ? "Üretime alınmayı bekliyor" : "Satın alma bekliyor") : "Üretimde";
  const gir = "border border-slate-300 rounded-md px-2 py-1 bg-white w-full";
  const dugme = "bg-blue-600 hover:bg-blue-700 text-white rounded-md px-3 py-1.5 text-sm font-semibold";
  const alan = (ad: string, el: React.ReactNode) => <label className="block text-sm"><span className="font-semibold">{ad}</span>{el}</label>;

  function siparis() {
    if (!d.s.no.trim()) return dur("Sipariş no ya da iş emri no giriniz.");
    if (!imalatNoSerisi(d.s.no, 1)) return dur("İmalat numarası sayı ile bitmelidir (örn. 990001).");
    if (adet < 1) return dur("Adet en az 1 olmalıdır.");
    if (adet > 20) return dur("Alıştırmada en fazla 20 adet deneyin.");
    git({ adim: 1 }, "Sipariş kaydedildi. Sıradaki adım: Proje Siparişi. Dikkat: Üretim Takip'te henüz hiçbir araç yok.", [
      ["kayitlar--musteri-siparisleri", "1 yeni sipariş"],
      ["kayitlar--siparis-akisi", "Proje siparişi bekliyor"],
      ["dashboard", `Toplam Sipariş +1, Toplam KG +${Number(d.s.kg) || 0}`],
    ]);
  }
  function proje() {
    if (!d.p.kisi) return dur("Projeyi yapan kişiyi seçiniz.");
    if (d.p.bit && d.p.bit < d.p.bas) return dur("Proje bitiş tarihi başlangıçtan önce olamaz.");
    git({ adim: 2 }, `Proje siparişi kaydedildi. Sipariş üretime düştü (${adet} adet, Beklemede).`, [
      ["uretim--takip", `${adet} yeni araç, Beklemede`],
      ["kayitlar--proje-siparisleri", `${d.p.kisi}, ${projeGun(d.p.bas, d.p.bit) ?? "-"} gün`],
      ["kayitlar--siparis-akisi", "Satın alma bekliyor"],
      ["dashboard", `Üretim Kaydı +${adet}`],
    ]);
  }

  return (
    <div className="space-y-3">
      <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-3 text-sm text-emerald-950">
        <b>Burada istediğinizi deneyin.</b> Alıştırma gerçek kayıtlara hiçbir şey yazmaz. Soldaki adımı yapın, sağda programın hangi sayfalarının değiştiğini görün.
      </div>
      <ol className="flex flex-wrap gap-1 text-sm">
        {ADIM.map((a, i) => <li key={a} className={`rounded-md border px-2 py-1 ${i === d.adim ? "bg-blue-600 border-blue-600 text-white font-semibold" : i < d.adim ? "bg-emerald-100 border-emerald-300 text-emerald-900" : "bg-white border-slate-200 text-slate-600"}`}>{i < d.adim ? "✓ " : `${i + 1}. `}{a}</li>)}
        <li className="ml-auto"><button type="button" onClick={() => { setD(BAS); setMesaj(null); setDegisen([]); }} className="border border-slate-300 bg-white rounded-md px-2 py-1">Baştan başla</button></li>
      </ol>
      <div className="grid lg:grid-cols-2 gap-3">
        <section className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
          <h2 className="font-bold text-lg">{d.adim + 1}. {ADIM[d.adim]}</h2>
          {d.adim === 0 && (
            <>
              <p className="text-sm">Müşteri {d.s.musteri}, {d.s.adet || "?"} araç istedi. Değerleri değiştirebilirsiniz.</p>
              <div className="grid grid-cols-2 gap-2">
                {alan("Başlangıç İmalat No", <input id="al-no" className={gir} value={d.s.no} onChange={(e) => setD({ ...d, s: { ...d.s, no: e.target.value } })} />)}
                {alan("Adet", <input id="al-adet" type="number" className={gir} value={d.s.adet} onChange={(e) => setD({ ...d, s: { ...d.s, adet: e.target.value } })} />)}
                {alan("Proje adı", <input id="al-proje" className={gir} value={d.s.proje} onChange={(e) => setD({ ...d, s: { ...d.s, proje: e.target.value } })} />)}
                {alan("Siyah sac kg", <input id="al-kg" type="number" className={gir} value={d.s.kg} onChange={(e) => setD({ ...d, s: { ...d.s, kg: e.target.value } })} />)}
              </div>
              <button type="button" className={dugme} onClick={siparis}>Siparişi kaydet</button>
            </>
          )}
          {d.adim === 1 && (
            <>
              <p className="text-sm">Projeyi kim yaptı, kaç gün sürdü? Kişiyi seçmeden kaydetmeyi de deneyin, uyarıyı görün.</p>
              <div className="grid grid-cols-2 gap-2">
                {alan("Projeyi yapan kişi", <select id="al-kisi" className={gir} value={d.p.kisi} onChange={(e) => setD({ ...d, p: { ...d.p, kisi: e.target.value } })}><option value="">Kişi seçiniz</option><option>ORNEK KİŞİ A</option><option>ORNEK KİŞİ B</option></select>)}
                <p className="text-sm self-end py-1">Proje süresi: <b>{projeGun(d.p.bas, d.p.bit) ?? "-"} gün</b></p>
                {alan("Projeye başlama", <input id="al-bas" type="date" className={gir} value={d.p.bas} onChange={(e) => setD({ ...d, p: { ...d.p, bas: e.target.value } })} />)}
                {alan("Proje bitişi", <input id="al-bit" type="date" className={gir} value={d.p.bit} onChange={(e) => setD({ ...d, p: { ...d.p, bit: e.target.value } })} />)}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={dugme} onClick={proje}>Kaydet ve üretime düşür</button>
                <button type="button" className="border border-slate-300 rounded-md px-3 py-1.5 text-sm" onClick={() => dur("Bu siparişin proje siparişi girilmemiş. Önce proje siparişini girin; sonra üretime alınabilir.")}>Projeyi girmeden Üretime Al&apos;ı dene</button>
              </div>
            </>
          )}
          {d.adim === 2 && (
            <>
              <p className="text-sm">Malzemeler geldi mi? Geldiyse tek işaret yeterlidir.</p>
              <button type="button" className={dugme} onClick={() => git({ adim: 3, alindi: true }, "Satın alma işareti verildi.", [["kayitlar--siparis-akisi", "Üretime alınmayı bekliyor"], ["kayitlar--proje-siparisleri", "Satın alma: Yapıldı"]])}>Satın almaları yapıldı</button>
            </>
          )}
          {d.adim === 3 && (
            <>
              <p className="text-sm">Araçlar hâlâ Beklemede. Üretimi başlatın.</p>
              <button type="button" className={dugme} onClick={() => git({ adim: 4, uretimde: true }, `${adet} kayıt üretime alındı.`, [["uretim--takip", "Durum: Üretime Alındı"], ["veri-girisi--uretim-asamalari", "Araçlar seçim listesine geldi"], ["uretim--kapasite", "Araçlara personel saati girilebilir"], ["kayitlar--siparis-akisi", "Üretimde"]])}>Üretime Al ({adet})</button>
            </>
          )}
          {d.adim === 4 && (
            <>
              <p className="text-sm">{nolar[0]} numaralı aracın aşamalarına basın. Her basışta sıra: ○ Bekliyor, ✓ Yapıldı, ✗ Yapılmadı.</p>
              <div className="grid grid-cols-2 gap-1">
                {ASAMALAR.map((a) => {
                  const x = d.asama[a] || "Bekliyor";
                  return <button key={a} type="button" onClick={() => { const asama = { ...d.asama, [a]: sonrakiDurum(x) }; const n = Math.round((ASAMALAR.filter((b) => (asama[b] || "Bekliyor") !== "Bekliyor").length / ASAMALAR.length) * 100); git({ asama }, `${a}: ${sonrakiDurum(x)}. Üretim %${n}.`, [["uretim--takip", `${nolar[0]}: %${n}`], ["uretim--dashboard", "İlerleme çubuğu"], ["kayitlar--siparis-akisi", "Ortalama yüzde"]]); }} className={`text-left border rounded-md px-2 py-1 text-sm ${x === "Yapıldı" ? "bg-emerald-100 border-emerald-400 text-emerald-950" : x === "Yapılmadı" ? "bg-red-100 border-red-300 text-red-950" : "bg-white border-slate-300"}`}>{x === "Yapıldı" ? "✓" : x === "Yapılmadı" ? "✗" : "○"} {a}</button>;
                })}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" className="border border-slate-300 rounded-md px-3 py-1.5 text-sm" onClick={() => git({ asama: Object.fromEntries(ASAMALAR.map((a) => [a, "Yapıldı" as AsamaDurum])) }, "Bütün aşamalar kapandı, araç Tamamlandı oldu.", [["uretim--takip", `${nolar[0]}: %100, Tamamlandı`], ["dashboard", "Bitmemiş araç sayısı 1 azaldı"]])}>Hepsini tamamla</button>
                <button type="button" className={dugme} onClick={() => { setD({ ...d, adim: 5 }); setMesaj(null); setDegisen([]); }}>Sonraki: fazla mesai</button>
              </div>
            </>
          )}
          {d.adim === 5 && (
            <>
              <p className="text-sm">Bir gün seçip saat girin. İş gününde 9 saatten sonrası, hafta sonu ve resmi tatilde saatin tamamı fazla mesaidir.</p>
              <div className="grid grid-cols-2 gap-2">
                {alan("Çalışma günü", <input id="al-gun" type="date" className={gir} value={gun} onChange={(e) => setGun(e.target.value)} />)}
                {alan("Gerçekleşen saat", <input id="al-saat" type="number" className={gir} value={saat} onChange={(e) => setSaat(e.target.value)} />)}
              </div>
              <p className="text-sm">Seçilen gün: <b>{gun ? GUN_ADI[gunTuru(gun, TATIL)] : "-"}</b> {TATIL.get(gun)?.aciklama}</p>
              <button type="button" className={dugme} onClick={() => { const n = Number(saat); if (!gun || !(n > 0)) return dur("Gün ve saat giriniz."); const t = gunTuru(gun, TATIL), l = [...d.mesai, { tarih: gun, saat: n }], ek = mesaiBul(l) - mesaiToplam; git({ mesai: l }, ek ? `${GUN_ADI[t]}: ${n} saatin ${ek} saati fazla mesai oldu.` : `${GUN_ADI[t]}: çalışma kaydedildi, fazla mesai yok.`, ek ? [["uretim--kapasite", `Fazla mesai +${ek} saat`], ["dashboard", "Fazla Mesai rakamı arttı"]] : [["uretim--kapasite", "Gerçekleşen saat arttı"]]); }}>Çalışmayı kaydet</button>
            </>
          )}
          {mesaj && <p role="status" className={`rounded-md border p-2 text-sm font-semibold ${mesaj.iyi ? "bg-emerald-50 border-emerald-300 text-emerald-900" : "bg-red-50 border-red-300 text-red-900"}`}>{mesaj.iyi ? "✓" : "⚠"} {mesaj.m}</p>}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-4">
          <h2 className="font-bold text-lg">Programda şu an görünen</h2>
          <table data-tf-skip="1" className="w-full text-sm mt-2">
            <tbody>
              {[
                ["Sipariş Akışı", akis],
                ["Üretim Takip", d.adim < 2 ? "Araç yok" : nolar.map((n, i) => `${n} ${i === 0 ? `${durum} %${yuzde}` : d.uretimde ? "Üretime Alındı %0" : "Beklemede %0"}`).join(" · ")],
                ["Proje süresi", d.adim < 2 ? "-" : `${projeGun(d.p.bas, d.p.bit) ?? "-"} gün, ${d.p.kisi}`],
                ["Ana Sayfa", d.adim === 0 ? "Sipariş 0, üretim kaydı 0" : `Sipariş 1, üretim kaydı ${nolar.length}, ${Number(d.s.kg) || 0} kg`],
                ["Fazla mesai", `${mesaiToplam} saat`],
              ].map(([a, b]) => <tr key={a} className="border-t border-slate-100"><th className="text-left py-1.5 pr-3 whitespace-nowrap align-top">{a}</th><td className="py-1.5">{b}</td></tr>)}
            </tbody>
          </table>
          <h3 className="font-bold mt-4">Son işlemin değiştirdiği sayfalar</h3>
          {!degisen.length && <p className="text-sm text-slate-600">Soldaki adımı yapınca burada listelenir.</p>}
          <ul className="mt-1 space-y-1">
            {degisen.map(([p, ne]) => <li key={p} className="border border-emerald-300 bg-emerald-50 text-emerald-950 rounded-md px-2 py-1 text-sm"><button type="button" onClick={() => ac(p)} className="font-semibold underline">{sayfaBul(p)!.bolum} &gt; {sayfaBul(p)!.ad}</button>: {ne}</li>)}
          </ul>
        </section>
      </div>
    </div>
  );
}
