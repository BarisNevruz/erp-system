// Firma ziyareti çıktıları: PDF (yazdırma), Word (.doc), WhatsApp metni, mail gövdesi, rapor.
import { IMZA_CSS, IMZA_HTML } from "./imza";
import { disaAktarmaIzni } from "./yetki-istemci";
import { ekIcerik, resimMi, type Ek } from "./ziyaret-dosya-istemci";

export type Ziyaret = {
  id?: string;
  ziyaret_no?: string | null;
  firma_adi: string;
  ziyaret_tarihi: string;
  baslangic_saati?: string | null;
  bitis_saati?: string | null;
  ziyaret_turu?: string | null;
  ziyaret_yeri?: string | null;
  ziyaret_amaci?: string | null;
  firma_yetkilisi?: string | null;
  yetkili_unvani?: string | null;
  yetkili_telefon?: string | null;
  yetkili_mail?: string | null;
  katilanlar?: string | null;
  gorusme_ozeti?: string | null;
  alinan_kararlar?: string | null;
  aksiyonlar?: string | null;
  sonraki_ziyaret?: string | null;
  durum?: string | null;
  olusturan?: string | null;
  taslak?: boolean | null;
};

// Gruplar: müşteriye satış/teslim, tedarikçi kontrol ve denetimleri, hizmet alınan firmalar.
// Tedarikçi türleri kalite literatüründeki ziyaret ve kontrol çeşitlerine dayanır (ilk numune, üretim sırasında, final, mal kabul; sistem/proses/ürün/uygunluk denetimi).
export const ZIYARET_GRUPLARI: { grup: string; turler: string[] }[] = [
  {
    grup: "Müşteri (sattığımız / teslim ettiğimiz)",
    turler: ["Ürün teslimi", "Satış / teklif görüşmesi", "Satış sonrası servis / garanti", "Müşteri memnuniyeti ziyareti"],
  },
  {
    grup: "Tedarikçi kontrolü",
    turler: [
      "Tedarikçi - ilk numune / ilk parça kontrolü",
      "Tedarikçi - ara kontrol (üretim sırasında)",
      "Tedarikçi - final kontrol (sevkiyat öncesi)",
      "Tedarikçi - mal kabul / teslim alma",
    ],
  },
  {
    grup: "Tedarikçi denetimi",
    turler: [
      "Tedarikçi denetimi - sistem (kalite yönetim sistemi)",
      "Tedarikçi denetimi - proses",
      "Tedarikçi denetimi - ürün",
      "Tedarikçi denetimi - uygunluk (mevzuat, sertifika)",
    ],
  },
  {
    grup: "Hizmet aldığımız firma",
    turler: ["Fason imalat / hizmet firması ziyareti", "Test / muayene / belgelendirme kuruluşu"],
  },
  { grup: "Diğer", turler: ["Fuar / etkinlik", "Diğer"] },
];
export type Gorusulen = { ad: string; unvan: string };

/** Görüşülen kişiler iki alanda satır satır tutulur (firma_yetkilisi: adlar, yetkili_unvani: unvanlar; aynı sırada). Eski tek kişilik kayıtlar aynen çalışır. */
export function kisilerAyir(z: { firma_yetkilisi?: string | null; yetkili_unvani?: string | null }): Gorusulen[] {
  const adlar = String(z.firma_yetkilisi ?? "").split("\n");
  const unvanlar = String(z.yetkili_unvani ?? "").split("\n");
  const n = Math.max(adlar.length, unvanlar.length);
  return Array.from({ length: n }, (_, i) => ({ ad: adlar[i] ?? "", unvan: unvanlar[i] ?? "" }));
}

export function kisilerBirlestir(liste: Gorusulen[], bosAt = false): { firma_yetkilisi: string; yetkili_unvani: string } {
  const l = bosAt ? liste.filter((k) => k.ad.trim() || k.unvan.trim()) : liste;
  return {
    // Yazarken boşluklar korunur; baştaki/sondaki boşluk yalnız kaydederken (bosAt) temizlenir.
    firma_yetkilisi: l.map((k) => (bosAt ? k.ad.replace(/\n/g, " ").trim() : k.ad.replace(/\n/g, " "))).join("\n"),
    yetkili_unvani: l.map((k) => (bosAt ? k.unvan.replace(/\n/g, " ").trim() : k.unvan.replace(/\n/g, " "))).join("\n"),
  };
}

/** "Ad - Unvan" satırları (boş olanlar atlanır). */
export function kisiSatirlari(z: { firma_yetkilisi?: string | null; yetkili_unvani?: string | null }): string[] {
  return kisilerAyir(z)
    .filter((k) => k.ad.trim() || k.unvan.trim())
    .map((k) => [k.ad.trim(), k.unvan.trim()].filter(Boolean).join(" - "));
}

export const ZIYARET_TURLERI = ZIYARET_GRUPLARI.flatMap((g) => g.turler);
export const ZIYARET_DURUMLARI = ["Planlandı", "Yapıldı", "Ertelendi", "İptal"];

export function esc(v: unknown) {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
const metin = (v: unknown) => esc(v).replace(/\n/g, "<br>") || "-";

export function tarihTr(t?: string | null) {
  if (!t) return "-";
  const [y, m, g] = String(t).slice(0, 10).split("-");
  return y && m && g ? `${g}.${m}.${y}` : String(t);
}

function saatAraligi(z: Ziyaret) {
  if (z.baslangic_saati && z.bitis_saati) return `${z.baslangic_saati} - ${z.bitis_saati}`;
  return z.baslangic_saati || z.bitis_saati || "-";
}

/** Tek ziyaretin rapor gövdesi (PDF, Word ve mail aynı içeriği kullanır). */
function eklerHtml(ekler: Ek[] | undefined, resimle: boolean, mod: "pdf" | "word" = "pdf") {
  if (!ekler || !ekler.length) return "";
  const resimler = resimle ? ekler.filter((e) => resimMi(e) && e.url) : [];
  const digerleri = ekler.filter((e) => !resimler.includes(e));
  // Fotoğraflar satırda 3 tane, eşit boyda küçük resimler; dosya adı yazılmaz.
  const hucre = (e: Ek) =>
    `<td style="border:none;padding:3px;width:33%;vertical-align:top;text-align:center">` +
    (mod === "word"
      ? `<img src="${esc(e.url)}" alt="" width="200">`
      : `<img src="${esc(e.url)}" alt="" style="width:100%;border:1px solid #cbd5e1;display:block">`) +
    `</td>`;
  let izgara = "";
  for (let i = 0; i < resimler.length; i += 3) {
    const satir = resimler.slice(i, i + 3);
    while (satir.length < 3) satir.push(null as unknown as Ek);
    izgara += `<tr>${satir.map((e) => (e ? hucre(e) : `<td style="border:none;width:33%"></td>`)).join("")}</tr>`;
  }
  return (
    `<h2>Ekler (${ekler.length})</h2>` +
    (izgara ? `<table style="width:100%;border-collapse:collapse;border:none;table-layout:fixed"><tbody>${izgara}</tbody></table>` : "") +
    (digerleri.length ? `<ul>${digerleri.filter((e) => !resimMi(e)).map((e) => `<li>${esc(e.dosya_adi)}</li>`).join("")}</ul>` : "")
  );
}

export function ziyaretGovde(z: Ziyaret, ekler?: Ek[], resimle = false, mod: "pdf" | "word" = "pdf") {
  const satir = (a: string, d: string) => `<tr><th style="width:32%">${esc(a)}</th><td>${d}</td></tr>`;
  return `<table class="bilgi">
${satir("Ziyaret no", metin(z.ziyaret_no))}
${satir("Firma", metin(z.firma_adi))}
${satir("Tarih / saat", `${tarihTr(z.ziyaret_tarihi)} · ${esc(saatAraligi(z))}`)}
${satir("Ziyaret türü", metin(z.ziyaret_turu))}
${satir("Durum", metin(z.durum))}
${satir("Ziyaret yeri", metin(z.ziyaret_yeri))}
${satir("Ziyaret amacı", metin(z.ziyaret_amaci))}
${satir("Görüşülen kişiler", metin(kisiSatirlari(z).join("\n")))}
${satir("Telefon / e-posta", metin([z.yetkili_telefon, z.yetkili_mail].filter(Boolean).join(" · ")))}
${satir("Katılanlar (bizden)", metin(z.katilanlar))}
</table>
<h2>Görüşme özeti</h2><div class="kutu">${metin(z.gorusme_ozeti)}</div>
<h2>Alınan kararlar</h2><div class="kutu">${metin(z.alinan_kararlar)}</div>
<h2>Aksiyonlar</h2><div class="kutu">${metin(z.aksiyonlar)}</div>
${eklerHtml(ekler, resimle, mod)}
<p class="alt">Sonraki ziyaret: ${tarihTr(z.sonraki_ziyaret)}${z.olusturan ? " · Kaydeden: " + esc(z.olusturan) : ""}</p>`;
}

const STIL = `
body{font-family:Arial,Helvetica,sans-serif;color:#111827;margin:0;padding:18px;font-size:12px}
h1{font-size:20px;margin:0 0 2px}h2{font-size:13px;margin:14px 0 4px;color:#1e293b;border-bottom:1px solid #cbd5e1;padding-bottom:2px}
.alt{color:#475569;font-size:11px;margin:10px 0 0}
table{width:100%;border-collapse:collapse}
th,td{border:1px solid #cbd5e1;padding:5px 7px;text-align:left;vertical-align:top;font-size:12px}
th{background:#eef2f7;font-weight:bold}
.kutu{border:1px solid #cbd5e1;padding:7px 9px;min-height:36px;font-size:12px;line-height:1.45}
thead{display:table-header-group}tr{page-break-inside:avoid}`;

export function belge(baslik: string, govde: string, yazdir: boolean) {
  return `<!doctype html><html lang="tr"><head><meta charset="utf-8"><title>${esc(baslik)}</title>
<style>@page{size:A4 portrait;margin:12mm}${STIL}${IMZA_CSS}</style></head><body>${yazdir ? IMZA_HTML : ""}
<h1>${esc(baslik)}</h1>
<p class="alt">Rapor tarihi: ${new Date().toLocaleDateString("tr-TR")}</p>
${govde}
${yazdir ? '<script>window.onload=function(){setTimeout(function(){window.print();},300);};</script>' : ""}
</body></html>`;
}

// Pencere, tıklamanın hemen içinde açılır (açılır pencere engeline takılmaması için); içerik hazır olunca yazılır.
export async function yazdirPenceresi(html: string | Promise<string>) {
  const win = window.open("", "_blank");
  if (!win) {
    alert("PDF penceresi açılamadı. Tarayıcınızın açılır pencere engelini bu site için kapatın.");
    return;
  }
  win.document.write("<p style='font-family:Arial'>Rapor hazırlanıyor...</p>");
  try {
    const icerik = await html;
    win.document.open();
    win.document.write(icerik);
    win.document.close();
  } catch {
    win.close();
    alert("Rapor hazırlanamadı.");
  }
}

/** Tek ziyaret: yazdırma penceresi açılır, "PDF olarak kaydet" seçilir. */
export function ziyaretPdf(z: Ziyaret, ekler?: Promise<Ek[]>) {
  if (!disaAktarmaIzni()) return;
  yazdirPenceresi(
    (async () => belge(`Firma Ziyaret Formu - ${z.firma_adi}`, ziyaretGovde(z, ekler ? await ekler : [], true), true))()
  );
}

function dosyaAdi(s: string) {
  return (
    s
      .toLocaleLowerCase("tr-TR")
      .replace(/ğ/g, "g").replace(/ü/g, "u").replace(/ş/g, "s").replace(/ı/g, "i").replace(/ö/g, "o").replace(/ç/g, "c")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "ziyaret"
  );
}

/** Word'ün açabildiği .doc dosyası indirir (HTML tabanlı; Word'de biçimiyle açılır). */
export function wordIndir(baslik: string, govde: string, ad: string) {
  if (!disaAktarmaIzni()) return;
  const icerik =
    `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">` +
    belge(baslik, govde, false).replace(/^<!doctype html><html lang="tr">/, "");
  const blob = new Blob(["\ufeff", icerik], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi(ad) + ".doc";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

function utf8Base64(metinVeri: string) {
  const buf = new TextEncoder().encode(metinVeri);
  let s = "";
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}
const satirla = (b64: string) => b64.replace(/(.{76})/g, "$1\r\n");

/** Resimleri içine gömen tek dosyalık Word belgesi (MHTML; Word'de doğrudan açılır). */
function wordResimliIndir(baslik: string, govde: string, ad: string, resimler: { loc: string; tur: string; base64: string }[]) {
  const sinir = "----=_ERP_" + Math.random().toString(36).slice(2);
  const html = belge(baslik, govde, false);
  const parcalar = [
    `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${sinir}"; type="text/html"\r\n\r\n`,
    `--${sinir}\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: file:///C:/ziyaret.htm\r\n\r\n${satirla(utf8Base64(html))}\r\n`,
    ...resimler.map((r) => `--${sinir}\r\nContent-Type: ${r.tur}\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ${r.loc}\r\n\r\n${satirla(r.base64)}\r\n`),
    `--${sinir}--\r\n`,
  ];
  const blob = new Blob(parcalar, { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = dosyaAdi(ad) + ".doc";
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Word: fotoğraflar belgeye gömülür; diğer ekler dosya adı olarak listelenir. */
export async function ziyaretWord(z: Ziyaret, ekler?: Promise<Ek[]>) {
  if (!disaAktarmaIzni()) return;
  const liste = ekler ? await ekler : [];
  const baslik = `Firma Ziyaret Formu - ${z.firma_adi}`;
  const ad = `ziyaret-${z.firma_adi}-${z.ziyaret_tarihi}`;
  const gomulu: { loc: string; tur: string; base64: string }[] = [];
  const isleyen: Ek[] = [];
  let n = 0;
  for (const e of liste) {
    if (resimMi(e)) {
      const ic = await ekIcerik(e.id);
      if (ic) {
        n++;
        const loc = `file:///C:/ek${n}.jpg`;
        gomulu.push({ loc, tur: ic.tur, base64: ic.base64 });
        isleyen.push({ ...e, url: loc });
        continue;
      }
    }
    isleyen.push({ ...e, url: undefined });
  }
  if (gomulu.length) return wordResimliIndir(baslik, ziyaretGovde(z, isleyen, true, "word"), ad, gomulu);
  wordIndir(baslik, ziyaretGovde(z, isleyen, false), ad);
}

/** WhatsApp için düz metin özet. */
export function ziyaretWhatsappMetni(z: Ziyaret) {
  const s = (a: string, d?: string | null) => (d && String(d).trim() ? `${a}: ${String(d).trim()}\n` : "");
  return (
    `*FİRMA ZİYARET RAPORU*\n` +
    s("Firma", z.firma_adi) +
    s("Tarih", `${tarihTr(z.ziyaret_tarihi)} ${saatAraligi(z) !== "-" ? saatAraligi(z) : ""}`.trim()) +
    s("Tür", z.ziyaret_turu) +
    s("Durum", z.durum) +
    s("Yer", z.ziyaret_yeri) +
    s("Amaç", z.ziyaret_amaci) +
    (kisiSatirlari(z).length ? `Görüşülen:\n${kisiSatirlari(z).map((x) => "- " + x).join("\n")}\n` : "") +
    s("Katılanlar", z.katilanlar) +
    (z.gorusme_ozeti ? `\n*Görüşme özeti*\n${z.gorusme_ozeti}\n` : "") +
    (z.alinan_kararlar ? `\n*Alınan kararlar*\n${z.alinan_kararlar}\n` : "") +
    (z.aksiyonlar ? `\n*Aksiyonlar*\n${z.aksiyonlar}\n` : "") +
    (z.sonraki_ziyaret ? `\nSonraki ziyaret: ${tarihTr(z.sonraki_ziyaret)}` : "")
  ).trim();
}

/** Türkiye numarasını wa.me biçimine çevirir; geçersizse boş döner. */
export function whatsappNumara(tel?: string | null) {
  let d = String(tel ?? "").replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 11 && d.startsWith("0")) d = "9" + d; // 05xx -> 905xx
  if (d.length === 10) d = "90" + d;
  return d.length >= 11 && d.length <= 15 ? d : "";
}

/** Ziyaret listesi raporu: özet sayıları + tablo. */
export function raporGovde(liste: Ziyaret[]) {
  const say = (anahtar: (z: Ziyaret) => string) => {
    const m = new Map<string, number>();
    liste.forEach((z) => m.set(anahtar(z) || "-", (m.get(anahtar(z) || "-") || 0) + 1));
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const ozet = (baslik: string, kayit: [string, number][]) =>
    `<table style="margin-bottom:10px"><thead><tr><th>${esc(baslik)}</th><th style="width:60px">Adet</th></tr></thead><tbody>${kayit
      .map(([a, n]) => `<tr><td>${esc(a)}</td><td>${n}</td></tr>`)
      .join("")}</tbody></table>`;
  const tablo = `<table><thead><tr><th>Tarih</th><th>Firma</th><th>Tür</th><th>Durum</th><th>Görüşülen</th><th>Amaç</th><th>Alınan kararlar</th></tr></thead><tbody>${liste
    .map(
      (z) =>
        `<tr><td>${tarihTr(z.ziyaret_tarihi)}</td><td>${esc(z.firma_adi)}</td><td>${esc(z.ziyaret_turu)}</td><td>${esc(z.durum)}</td><td>${metin(kisiSatirlari(z).join("\n"))}</td><td>${esc(z.ziyaret_amaci)}</td><td>${metin(z.alinan_kararlar)}</td></tr>`
    )
    .join("")}</tbody></table>`;
  return `<p><b>${liste.length}</b> ziyaret</p>
<h2>Duruma göre</h2>${ozet("Durum", say((z) => z.durum || ""))}
<h2>Türe göre</h2>${ozet("Tür", say((z) => z.ziyaret_turu || ""))}
<h2>Firmaya göre</h2>${ozet("Firma", say((z) => z.firma_adi))}
<h2>Ziyaret listesi</h2>${tablo}`;
}

export function raporPdf(liste: Ziyaret[], not: string) {
  if (!disaAktarmaIzni()) return;
  yazdirPenceresi(belge("Firma Ziyaret Raporu" + (not ? " - " + not : ""), raporGovde(liste), true).replace("size:A4 portrait", "size:A4 landscape"));
}

export function raporWord(liste: Ziyaret[], not: string) {
  wordIndir("Firma Ziyaret Raporu" + (not ? " - " + not : ""), raporGovde(liste), "ziyaret-raporu");
}
