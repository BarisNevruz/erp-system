// Sipariş (iş emri) ve sac kesim mailinden alanları çıkarır. Saf işlevler: ağ ve ekran yok, testle doğrulanır.
export type BelgeEki = { ad: string; metin?: string; tablo?: unknown[][] };
export type MailBilgi = { konu: string; metin: string; tarih: string };

export const KG_ALAN = ["siyah_sac_kg", "mc700_strenx_kg", "hardox_kg", "crni_kg", "aluminyum_kg", "diger_kg"] as const;
export type KgAlan = (typeof KG_ALAN)[number];
export const KG_ADI: Record<KgAlan, string> = { siyah_sac_kg: "Siyah sac", mc700_strenx_kg: "MC700 / Strenx", hardox_kg: "Hardox / NM450", crni_kg: "Paslanmaz", aluminyum_kg: "Alüminyum", diger_kg: "Diğer" };
export type Kilolar = Record<KgAlan, number>;
export const bosKilo = (): Kilolar => Object.fromEntries(KG_ALAN.map((k) => [k, 0])) as Kilolar;
export const kiloToplam = (k: Kilolar) => Math.round(KG_ALAN.reduce((t, a) => t + (k[a] || 0), 0) * 100) / 100;

export type SiparisTaslak = { is_emri_no: string; proje_adi: string; musteriMail: string; ulke: string; urun: string; adet: number; siparis_tarihi: string; terminler: { tarih: string; adet: number | null }[]; /** Kendiliğinden kaydı durdurur, kişinin bakması gerekir */ uyarilar: string[]; /** Yalnız haber verir */ bilgi: string[] };
export type SacTaslak = { proje_adi: string; musteriMail: string; ulke: string; urun: string; adet: number; imalat_no: string; numaralar: string[]; kilo: Kilolar; excelKilo: Kilolar | null; parca: number; takim: number; /** İşin adı: "Ekteki parçalar ... projesinde" ya da mail konusu */ neIcin: string; /** Mail metninde geçen iş emri no */ metinEmir: string; /** Excel başlığındaki iş emri no; şablondan kalmış olabilir */ excelEmir: string; uyarilar: string[] };

const b = (s: string) => s.toLocaleUpperCase("tr-TR").replace(/İ/g, "I").replace(/Ş/g, "S").replace(/Ğ/g, "G").replace(/Ü/g, "U").replace(/Ö/g, "O").replace(/Ç/g, "C");
export const sade = b;
const tarihCevir = (s: string) => { const m = s.match(/(\d{1,2})[./](\d{1,2})[./](20\d{2})/); return m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : ""; };
export const gunAy = (t: string) => t.split("-").reverse().join(".");
/** "1.152", "1152,5", "1,152.40" */
export function sayiOku(s: string): number {
  let t = s.replace(/\s/g, "");
  if (t.includes(",") && t.includes(".")) t = t.lastIndexOf(",") > t.lastIndexOf(".") ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (/^\d{1,3}([.,]\d{3})+$/.test(t)) t = t.replace(/[.,]/g, "");
  else t = t.replace(",", ".");
  return Number(t) || 0;
}
/** Elle yazılan sayı, Türkçe: "1.152" bin yüz elli iki, "13,199" on üç virgül yüz doksan dokuz. */
export function elleSayi(s: string): number {
  const t = s.replace(/\s/g, "");
  return Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(",", ".")) || 0;
}
/** Yanıtlanan veya iletilen eski mailin metni okunmaz. */
const ustMetin = (m: string) => { const t = m.replace(/\r/g, "").replace(/\u00a0/g, " "), i = t.search(/\n\s*(Kimden|From|Gönderen)\s*:.*\n\s*(Gönderildi|Sent|Tarih|Date)\s*:/i); return i > 60 ? t.slice(0, i) : t; };
export function malzemeAlani(s: unknown): KgAlan {
  const m = b(String(s ?? "")).replace(/\s+/g, "");
  if (/HARDOX|NM4|NM5|HB4|HB5/.test(m)) return "hardox_kg";
  if (/PASLANMAZ|AISI|CRNI|INOX|^30[14]|^316/.test(m)) return "crni_kg";
  if (/ALUM|^ALU?\b|^AL[MS]|5083|5754|6082/.test(m)) return "aluminyum_kg";
  if (/MC\d{3}|STRENX|S[67]\d\dMC|S700|DOMEX/.test(m)) return "mc700_strenx_kg";
  if (/SIYAH|S235|S275|S355|ST37|ST44|ST52|DKP/.test(m)) return "siyah_sac_kg";
  return "diger_kg";
}
/** Konu: "3155 - TMT INTERNATIONAL (İtalya) 15x Şasi Siparişi" */
function konuOku(konu: string) {
  const m = konu.replace(/^\s*((re|fw|fwd|ynt|ilt)\s*:\s*)+/i, "").match(/^(?:\d+\s*-\s*)?(.+?)\s*(?:\(([^)]+)\))?\s+(\d+)\s*x\s*(.+?)\s*(?:sipariş.*)?$/i);
  return m ? { musteri: m[1].trim(), ulke: (m[2] || "").trim(), adet: Number(m[3]), urun: m[4].trim() } : { musteri: "", ulke: "", adet: 0, urun: "" };
}
const PROJE = /\b([A-ZÇĞİÖŞÜ]{2,5}-\d{1,3})\b/;

export function mailTuru(mail: MailBilgi, ekler: BelgeEki[]): "siparis" | "sac" | "" {
  const t = b(ustMetin(mail.metin));
  if (ekler.some((e) => /KESINLESMIS SIPARIS FORMU/.test(b(e.metin || "")))) return "siparis";
  if (/IMALAT\s*NO/.test(t) && /=\s*[\d.,]+\s*KG/.test(t)) return "sac";
  if (/SIPARIS\s*NO\s*:?\s*STR\d+/.test(t)) return "siparis";
  // İmalat no olmayan sac siparişi (genel kullanım): malzeme satırı ya da parça listesi yeter.
  if (/PARCA|SAC|KESIM/.test(t) && ([...t.matchAll(/^\s*([^=\n]+?)\s*=\s*[\d.,]+\s*KG/gm)].some((m) => malzemeAlani(m[1]) !== "diger_kg") || ekler.some((e) => e.tablo && parcaListesi(e.tablo)))) return "sac";
  return "";
}

export function siparisOku(mail: MailBilgi, ekler: BelgeEki[]): SiparisTaslak[] {
  const metin = ustMetin(mail.metin), konu = konuOku(mail.konu), firma = metin.match(/([^\n]+?)\s*(?:\(([^)\n]+)\))?\s*firmas[ıi]ndan/i);
  // Mail metni: her "Sipariş no" bir sipariş başlatır; proje no ve sevk tarihleri sıradaki siparişe kadar ona aittir.
  const isaret = [...metin.matchAll(/Sipari[şs]\s*no\s*:\s*(STR\s*\d+)/gi)];
  const parca = new Map(isaret.map((m, i) => [m[1].replace(/\s/g, "").toUpperCase(), metin.slice(m.index!, isaret[i + 1]?.index ?? metin.length)]));
  const form = new Map<string, { urun: string; adet: number; tarih: string }>();
  for (const e of ekler) {
    if (!e.metin || !/KESINLESMIS SIPARIS FORMU/.test(b(e.metin))) continue;
    const no = e.metin.match(/STR\s*\d{4,}/i)?.[0].replace(/\s/g, "").toUpperCase(); if (!no) continue;
    // Ürün satırı: KOD  AÇIKLAMA  ÜRÜN BİLGİSİ  MİKTAR  BİRİM
    const u = [...e.metin.matchAll(/^\s*\d+(?:\.\d+)+\s{2,}(.+?)\s{2,}([\d.,]+)\s+(?:ADET|TAKIM|KG|SET)\b/gim)];
    form.set(no, { urun: u.map((x) => x[1].split(/\s{2,}/).slice(1).join(" ") || x[1]).join(" + "), adet: u.reduce((t, x) => t + sayiOku(x[2]), 0), tarih: tarihCevir(e.metin.match(/Tarihi\s*:?\s*([\d./]+)/i)?.[1] || "") });
  }
  const hepsi = [...new Set([...form.keys(), ...parca.keys()])].sort();
  return hepsi.map((no) => {
    const f = form.get(no), p = parca.get(no) || "", uyarilar: string[] = [], bilgi: string[] = [];
    const bolge = p || (hepsi.length === 1 ? metin : "");
    const terminler = [...bolge.matchAll(/(?:(\d+)\s*ade[td]\S*\s*)?(\d{1,2}[./]\d{1,2}[./]20\d{2})/gi)].map((m) => ({ tarih: tarihCevir(m[2]), adet: m[1] ? Number(m[1]) : null })).sort((x, y) => x.tarih.localeCompare(y.tarih));
    const adet = f?.adet || (hepsi.length === 1 ? konu.adet : 0), sevk = terminler.reduce((t, x) => t + (x.adet || 0), 0);
    if (!f) uyarilar.push("Bu siparişin iş emri PDF'i ekte yok; ürün ve adedi kontrol edin.");
    if (!p) uyarilar.push("Bu iş emri numarası mail metninde geçmiyor; proje adını elle yazın.");
    if (!terminler.length) bilgi.push("Mailde sevk tarihi yazmıyor, termin boş.");
    if (terminler.length > 1) bilgi.push(`${terminler.length} ayrı sevk var. Termin olarak ilk sevk yazıldı, hepsi açıklamada.`);
    if (sevk && adet && sevk !== adet) uyarilar.push(`Sevk adetleri toplamı ${sevk}, sipariş adedi ${adet}.`);
    return { is_emri_no: no, proje_adi: b(bolge).match(PROJE)?.[1] || "", musteriMail: (firma?.[1] || konu.musteri).trim(), ulke: (firma?.[2] || konu.ulke).trim(), urun: f?.urun || konu.urun, adet, siparis_tarihi: f?.tarih || mail.tarih, terminler, uyarilar, bilgi };
  });
}

/** Parça listesi Excel'i: MALZEME ve TOPLAM ... AĞIRLIĞI sütunlarından malzeme bazında kilo. */
export function parcaListesi(tablo: unknown[][]) {
  const bi = tablo.findIndex((r) => r.some((x) => b(String(x ?? "")).trim() === "MALZEME") && r.some((x) => /AGIRLI/.test(b(String(x ?? "")))));
  if (bi < 0) return null;
  const bas = tablo[bi].map((x) => b(String(x ?? "")).replace(/\s+/g, " ").trim()), m = bas.indexOf("MALZEME");
  const t = bas.findIndex((x) => /^TOPLAM.*AGIRLI/.test(x)), a = bas.findIndex((x) => /AGIRLIK\/TAKIM/.test(x)), tk = bas.indexOf("TAKIM");
  const kilo = bosKilo(), takim = new Set<number>(); let parca = 0;
  for (const r of tablo.slice(bi + 1)) {
    if (!String(r[m] ?? "").trim()) continue;
    const n = t >= 0 ? Number(r[t]) : Number(r[a]) * (Number(r[tk]) || 1);
    if (!(n > 0)) continue;
    kilo[malzemeAlani(r[m])] += n; parca++; if (Number(r[tk])) takim.add(Number(r[tk]));
  }
  KG_ALAN.forEach((k) => (kilo[k] = Math.round(kilo[k] * 100) / 100));
  return parca ? { kilo, parca, takim: [...takim], baslik: tablo.slice(0, bi).flat().filter((x) => typeof x === "string").join(" ") } : null;
}

export function sacOku(mail: MailBilgi, ekler: BelgeEki[]): SacTaslak {
  const metin = ustMetin(mail.metin), konu = konuOku(mail.konu), uyarilar: string[] = [], kilo = bosKilo();
  const satir = metin.split("\n").find((x) => /projesinde/i.test(x)) || "";
  const u = satir.match(/(\d+)\s*x\s*(.+?)\s+projesinde/i), im = metin.match(/[İIi]MALAT\s*NO\s*[:=]?\s*(\d+)(?:\s*[-–\/]\s*(\d+))?/i);
  const numaralar: string[] = [];
  if (im) { const ilk = Number(im[1]); let son = im[2] ? Number(im[2].length < im[1].length ? im[1].slice(0, -im[2].length) + im[2] : im[2]) : ilk; if (son < ilk || son - ilk > 200) { uyarilar.push(`İmalat no aralığı anlaşılamadı: ${im[0].trim()}`); son = ilk; } for (let i = ilk; i <= son; i++) numaralar.push(String(i).padStart(im[1].length, "0")); }
  for (const m of metin.matchAll(/^\s*([^=\n]+?)\s*=\s*([\d.,]+)\s*KG/gim)) if (!/TOPLAM/.test(b(m[1]))) kilo[malzemeAlani(m[1])] += sayiOku(m[2]);
  const yazan = metin.match(/TOPLAM[^=\n]*=\s*([\d.,]+)\s*KG/i);
  if (yazan && Math.abs(sayiOku(yazan[1]) - kiloToplam(kilo)) > 1) uyarilar.push(`Mailde toplam ${yazan[1]} kg yazıyor, kalemlerin toplamı ${kiloToplam(kilo)} kg.`);
  const adet = u ? Number(u[1]) : numaralar.length;
  const listeler = ekler.map((e) => e.tablo && parcaListesi(e.tablo)).filter((x): x is NonNullable<ReturnType<typeof parcaListesi>> => !!x);
  let excelKilo: Kilolar | null = null;
  if (listeler.length) {
    const x = bosKilo(); listeler.forEach((l) => KG_ALAN.forEach((k) => (x[k] = Math.round((x[k] + l.kilo[k]) * 100) / 100))); excelKilo = x;
    if (kiloToplam(kilo)) KG_ALAN.forEach((k) => { if (Math.abs(x[k] - kilo[k]) > Math.max(2, x[k] * 0.005)) uyarilar.push(`${KG_ADI[k]}: mailde ${kilo[k]} kg, Excel'de ${x[k]} kg.`); });
    const tk = [...new Set(listeler.flatMap((l) => l.takim))];
    if (adet && tk.some((n) => n !== adet)) uyarilar.push(`Mailde ${adet} araç, Excel'de ${tk.join(", ")} takım yazıyor.`);
    // Model kodu: H.800.000.14-E ile H.800.000.4E gibi farklar
    const kod = (s: string) => b(s).match(/[A-Z]\.\d{3}\.\d{3}\.[\dA-Z]+(?:-[A-Z])?/)?.[0].replace(/-/g, "") || "", k1 = kod(u?.[2] || ""), k2 = listeler.map((l) => kod(l.baslik)).find(Boolean) || "";
    if (k1 && k2 && k1 !== k2) uyarilar.push(`Model kodu mailde ${u![2]}, Excel'de ${k2} yazıyor.`);
  } else uyarilar.push("Parça listesi Excel'i ekte yok ya da okunamadı; kilolar yalnız mail metninden alındı.");
  if (numaralar.length && adet && numaralar.length !== adet) uyarilar.push(`${adet} araç yazıyor ama ${numaralar.length} imalat no var.`);
  if (konu.adet && adet && konu.adet < adet) uyarilar.push(`Mail konusunda ${konu.adet} adet, metinde ${adet} adet yazıyor.`);
  const metinKilo = kiloToplam(kilo);
  if (!metinKilo) uyarilar.push(excelKilo ? "Mail metninde kilo yok, Excel listesindeki kilolar alındı." : "Mail metninde kilo bulunamadı.");
  const is = metin.replace(/\s+/g, " ").match(/(?:parçalar[ıi]?|malzemeler[i]?|saclar[ıi]?|listedekiler)\s+(.{3,90}?)\s+(?:projesinde|projesi|işinde|imalat[ıi]nda|için|kullan[ıi]lmak)/i)?.[1];
  const neIcin = (is || mail.konu.replace(/^\s*((re|fw|fwd|ynt|ilt)\s*:\s*)+/i, "")).trim();
  return { proje_adi: b(satir || metin).match(PROJE)?.[1] || "", musteriMail: konu.musteri, ulke: konu.ulke, urun: (u?.[2] || konu.urun).trim(), adet, imalat_no: numaralar.length > 1 ? `${numaralar[0]}-${numaralar.at(-1)}` : numaralar[0] || "", numaralar, kilo: metinKilo || !excelKilo ? kilo : { ...excelKilo }, excelKilo, neIcin, metinEmir: (metin + " " + mail.konu).match(/STR\s*\d{4,}/i)?.[0].replace(/\s/g, "").toUpperCase() || "", excelEmir: listeler.map((l) => l.baslik.match(/STR\s*\d{4,}/i)?.[0]).find(Boolean)?.replace(/\s/g, "").toUpperCase() || "", takim: listeler.length === 1 && listeler[0].takim.length === 1 ? listeler[0].takim[0] : 0, parca: listeler.reduce((t, l) => t + l.parca, 0), uyarilar };
}
