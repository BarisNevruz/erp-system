// Outlook'tan sürüklenen .msg dosyasını tarayıcıda açar. Dosya sunucuya gönderilmez.
import * as XLSX from "xlsx";

export type MailEki = { ad: string; veri: Uint8Array; gomulu: boolean };
export type Mail = { kimlik: string; konu: string; gonderen: string; gonderenAdres: string; tarih: string; metin: string; ekler: MailEki[] };

const utf16 = new TextDecoder("utf-16le"), ansi = new TextDecoder("windows-1254"), utf8 = new TextDecoder("utf-8");
const iki = (n: number) => String(n).padStart(2, "0");

function htmlMetni(h: string) {
  const d = new DOMParser().parseFromString(h.replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|div|tr|li|h\d)>/gi, "\n</$1>"), "text/html");
  d.querySelectorAll("style,script").forEach((x) => x.remove());
  return d.body.textContent || "";
}

export function msgOku(bayt: Uint8Array): Mail {
  let cfb: any;
  try { cfb = XLSX.CFB.read(bayt, { type: "array" } as any); } catch { throw new Error("Dosya açılamadı. Outlook'tan kaydedilmiş .msg dosyası olmalı."); }
  const dosya = new Map<string, Uint8Array>();
  cfb.FullPaths.forEach((y: string, i: number) => { const f = cfb.FileIndex[i]; if (f.type === 2) dosya.set(y.split("/").slice(1).join("/"), f.content ? Uint8Array.from(f.content as any) : new Uint8Array()); });
  if (![...dosya.keys()].some((k) => k.startsWith("__properties_version1.0"))) throw new Error("Bu bir Outlook maili değil.");
  const metin = (on: string, no: string) => {
    const u = dosya.get(`${on}__substg1.0_${no}001F`), a = dosya.get(`${on}__substg1.0_${no}001E`);
    return (u ? utf16.decode(u) : a ? ansi.decode(a) : "").replace(/\0+$/, "");
  };
  // Gönderilme zamanı: sabit özellik tablosunda FILETIME (100 ns, 1601'den beri)
  let tarih = "";
  const oz = dosya.get("__properties_version1.0");
  if (oz) {
    const g = new DataView(oz.buffer, oz.byteOffset, oz.byteLength), bul = (etiket: number) => { for (let i = 32; i + 16 <= oz.length; i += 16) if (g.getUint32(i, true) === etiket) return new Date(Number(g.getBigUint64(i + 8, true) / BigInt(10000)) - 11644473600000); };
    const t = bul(0x00390040) || bul(0x0e060040);
    if (t && !isNaN(+t)) tarih = `${t.getFullYear()}-${iki(t.getMonth() + 1)}-${iki(t.getDate())}`;
  }
  let govde = metin("", "1000");
  if (!govde.trim()) { const h = dosya.get("__substg1.0_10130102"); govde = h ? htmlMetni(utf8.decode(h)) : metin("", "1013") && htmlMetni(metin("", "1013")); }
  const klasor = [...new Set([...dosya.keys()].map((k) => k.match(/^(__attach_version1\.0_#[0-9A-F]+\/)/i)?.[1]).filter(Boolean) as string[])].sort();
  const ekler = klasor.flatMap((k) => { const veri = dosya.get(`${k}__substg1.0_37010102`); return veri ? [{ ad: metin(k, "3707") || metin(k, "3704") || "ek", veri, gomulu: !!metin(k, "3712") && /\.(png|jpe?g|gif|bmp)$/i.test(metin(k, "3707") || metin(k, "3704")) }] : []; });
  const adres = metin("", "5D01") || metin("", "5D02") || metin("", "0C1F");
  const konu = metin("", "0037");
  return { kimlik: metin("", "1035").trim() || `${tarih}|${adres}|${konu}`, konu, gonderen: metin("", "0C1A"), gonderenAdres: adres.includes("@") ? adres.toLowerCase() : "", tarih, metin: govde, ekler };
}
