// Mailden okunan siparişi ve sac siparişini kaydeder. Elle girişle aynı yolu izler: sipariş > proje siparişi > "Beklemede" araçlar.
import { supabase } from "@/lib/supabase";
import { hepsiniGetir } from "@/lib/hepsini-getir";
import { birimleriSenkronla, imalatNoGecerliMi, kullanilanNumaralar } from "@/lib/uretime-al";
import { KG_ALAN, elleSayi, gunAy, kiloToplam, sade, type Kilolar, type SacTaslak, type SiparisTaslak } from "@/lib/mail-ayristir";
import type { Mail } from "@/lib/msg-oku";

export type Siparis = { id: string; siparis_no: string | null; is_emri_no: string | null; musteri: string | null; proje_adi: string | null; urun_tipi: string | null; adet: number | null; ulke: string | null; ms: string | null; termin_tarihi: string | null; siparis_tarihi: string | null; toplam_kg: number | null; sac_kesim_talep_tarihi: string | null; durum?: string | null } & Partial<Record<keyof Kilolar, number | null>>;
export type SacKaydi = { id: string; mail_tarihi: string | null; musteri: string | null; siparis: string | null; arac_adedi: number | null; imalat_no: string | null; toplam_kg: number | null; customer_order_id: string | null; proje_kodu?: string | null; mail_id?: string | null; kullanim?: string | null; notlar?: string | null } & Partial<Record<keyof Kilolar, number | null>>;
export type Baglam = { siparisler: Siparis[]; sac: SacKaydi[]; mailler: { id: string; kimlik: string; tur: string }[]; urunTipleri: string[]; musteriler: string[] };
export type SiparisFormu = { is_emri_no: string; proje_adi: string; musteri: string; ulke: string; ms: string; urun_tipi: string; adet: string; siparis_tarihi: string; termin_tarihi: string; aciklama: string };
export type SacFormu = { proje_kodu: string; musteri: string; siparis: string; adet: string; imalat_no: string; kilo: Record<keyof Kilolar, string>; siparisId: string; projeSiparisi: boolean; ulke: string; /** İş emri ve sipariş no'su olmayan, kendi atölyemizin siparişi */ genel: boolean; notlar: string; ayniKayit: "" | "ayri" | "yerine" };

const esit = (a: unknown, b: unknown) => sade(String(a ?? "")).replace(/\s/g, "") === sade(String(b ?? "")).replace(/\s/g, "") && !!String(a ?? "").trim();
const dolu = (x: unknown) => String(x ?? "").trim() !== "";
export const sayi = (s: string) => elleSayi(String(s || ""));

export async function baglamGetir(): Promise<{ veri: Baglam; hata?: string }> {
  const [o, s, m, u, c] = await Promise.all([
    hepsiniGetir((a, b) => supabase.from("customer_orders").select("*").order("id", { ascending: true }).range(a, b)),
    hepsiniGetir((a, b) => supabase.from("sac_siparisleri").select("*").order("id", { ascending: true }).range(a, b)),
    hepsiniGetir((a, b) => supabase.from("mail_kayitlari").select("id, kimlik, tur").order("id", { ascending: true }).range(a, b)),
    supabase.from("product_types").select("name").eq("active", true).order("name", { ascending: true }),
    supabase.from("customer_list").select("name").eq("active", true).order("name", { ascending: true }),
  ]);
  const ad = (l: any) => (l || []).map((x: any) => x.name).filter(Boolean) as string[];
  return { hata: [o, s, m, u, c].map((x) => x.error?.message).find(Boolean), veri: { siparisler: o.data, sac: s.data, mailler: m.data, urunTipleri: ad(u.data), musteriler: [...new Set([...o.data.map((x) => x.musteri).filter(Boolean), ...ad(c.data)])].sort((x, y) => x.localeCompare(y, "tr")) } };
}

/** Aynı proje önekli son sipariş (TMT-28 için TMT-25): müşterinin ERP'deki adı, ülke ve M/S oradan alınır. */
function oncekiSiparis(proje: string, b: Baglam) {
  const on = proje.match(/^(.+)-\d+$/)?.[1];
  return on ? b.siparisler.filter((o) => new RegExp(`^${on.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-\\d+$`).test(sade(o.proje_adi || "").trim())).sort((x, y) => String(y.siparis_tarihi || "").localeCompare(String(x.siparis_tarihi || "")))[0] : undefined;
}
function musteriBul(proje: string, mailAdi: string, b: Baglam) {
  const o = oncekiSiparis(proje, b)?.musteri;
  if (o) return o;
  const ilk = sade(mailAdi).split(/\s+/)[0];
  return b.musteriler.find((m) => esit(m, mailAdi)) || (ilk.length > 2 ? b.musteriler.filter((m) => sade(m).split(/\s+/)[0] === ilk).sort((x, y) => x.length - y.length)[0] : "") || "";
}
const URUN: [RegExp, RegExp][] = [[/YEDEK/, /YEDEK/], [/KESIM/, /KESIM/], [/S[AE]S[IE]/, /S[AE]S[IE]/], [/KONTEYNER|KTT/, /KONTEYNER/], [/DAMPER/, /DAMPER/], [/LOW\s?BED/, /LOWBED/], [/SILOBAS/, /SILOBAS/], [/KASA/, /KASA/], [/ROMORK/, /ROMORK/], [/PLATFORM/, /PLATFORM/]];
const urunBul = (u: string, b: Baglam) => { const e = URUN.find(([a]) => a.test(sade(u)))?.[1]; return e ? b.urunTipleri.find((x) => e.test(sade(x))) || "" : ""; };

export function siparisFormu(t: SiparisTaslak, b: Baglam): SiparisFormu {
  const o = oncekiSiparis(t.proje_adi, b);
  return { is_emri_no: t.is_emri_no, proje_adi: t.proje_adi, musteri: musteriBul(t.proje_adi, t.musteriMail, b), ulke: t.ulke || o?.ulke || "", ms: o?.ms || "", urun_tipi: urunBul(t.urun, b), adet: t.adet ? String(t.adet) : "", siparis_tarihi: t.siparis_tarihi, termin_tarihi: t.terminler[0]?.tarih || "", aciklama: [t.urun, t.terminler.length > 1 ? "Sevk: " + t.terminler.map((x) => `${x.adet ? x.adet + " adet " : ""}${gunAy(x.tarih)}`).join(", ") : ""].filter(Boolean).join(". ") };
}
/**
 * Sac siparişi yalnız kendi üretim numarasının siparişine yazılır. Aynı proje veya ürün daha önce üretilmişse eski sipariş (numarası farklı) uygun sayılmaz.
 * Henüz imalat numarası almamış sipariş uygundur; numara sac siparişiyle gelir.
 */
export function numaraUyar(o: Pick<Siparis, "siparis_no" | "adet">, imalat: string | null | undefined) {
  if (!imalatNoGecerliMi(o.siparis_no)) return true;
  const ilk = Number(String(imalat || "").split("-")[0]), bas = Number(String(o.siparis_no).replace(/\D/g, ""));
  return !!ilk && ilk >= bas && ilk < bas + Math.max(1, Number(o.adet) || 1);
}
export function siparisBul(proje: string, imalat: string, b: Baglam) {
  const p = b.siparisler.filter((o) => esit(o.proje_adi, proje) && o.durum !== "İptal" && numaraUyar(o, imalat));
  return p.length === 1 ? p[0] : p.find((o) => imalat && o.siparis_no === imalat.split("-")[0]) || (p.length ? undefined : b.siparisler.find((o) => imalat && o.siparis_no === imalat.split("-")[0]));
}
/** İmalat no, iş emri no ve bilinen proje kodu yoksa kendi atölyemiz içindir. "KALIP-2" gibi ERP'de olmayan kodlar proje sayılmaz. */
const genelMi = (t: SacTaslak, b: Baglam) => !t.imalat_no && !t.metinEmir && !(t.proje_adi && oncekiSiparis(t.proje_adi, b));
export const ATOLYE = "ATÖLYE";
export function sacFormu(t: SacTaslak, b: Baglam): SacFormu {
  const kiloF = Object.fromEntries(KG_ALAN.map((k) => [k, t.kilo[k] ? String(t.kilo[k]).replace(".", ",") : ""])) as SacFormu["kilo"];
  if (genelMi(t, b)) {
    const e = t.excelEmir && b.siparisler.find((x) => esit(x.is_emri_no, t.excelEmir));
    return { proje_kodu: "", musteri: ATOLYE, siparis: t.neIcin, adet: "", imalat_no: "", kilo: kiloF, siparisId: "", projeSiparisi: false, ulke: "", genel: true, ayniKayit: "", notlar: [t.parca && `${t.parca} çeşit parça${t.takim ? `, ${t.takim} takım` : ""}`, t.excelEmir && `Excel'de sipariş no ${t.excelEmir}${e ? ` (${e.musteri} ${e.proje_adi})` : ""} yazıyor, bağlanmadı`].filter(Boolean).join(". ") };
  }
  const o = siparisBul(t.proje_adi, t.imalat_no, b);
  return { proje_kodu: t.proje_adi, musteri: o?.musteri || musteriBul(t.proje_adi, t.musteriMail, b), siparis: `${t.adet || ""}x ${t.urun}${t.proje_adi ? ` (${t.proje_adi})` : ""}`.trim(), adet: t.adet ? String(t.adet) : "", imalat_no: t.imalat_no, kilo: kiloF, siparisId: o?.id || "", projeSiparisi: true, ulke: t.ulke, genel: false, notlar: "", ayniKayit: "" };
}
/** Mail hangi kayıtlı siparişe ait: önce iş emri no; iş emri no'su boş kayıtta proje adı ve adet. */
export function kayitliSiparis(f: SiparisFormu, b: Baglam): { o?: Siparis; belirsiz?: boolean } {
  const ayni = b.siparisler.filter((o) => esit(o.is_emri_no, f.is_emri_no)), tam = ayni.filter((o) => esit(o.proje_adi, f.proje_adi) && Number(o.adet) === Number(f.adet));
  if (ayni.length) return ayni.length === 1 ? { o: ayni[0] } : tam.length === 1 ? { o: tam[0] } : { belirsiz: true };
  const nosuz = b.siparisler.filter((o) => !dolu(o.is_emri_no) && o.durum !== "İptal" && esit(o.proje_adi, f.proje_adi) && Number(o.adet) === Number(f.adet));
  return nosuz.length === 1 ? { o: nosuz[0] } : {};
}
/** Kendiliğinden kaydı durduran nedenler. Boşsa mail bırakılınca doğrudan kaydedilir. */
export function siparisEngel(t: SiparisTaslak, f: SiparisFormu, b: Baglam): string[] {
  const e = [...t.uyarilar];
  if (!f.proje_adi) e.push("Proje adı bulunamadı."); if (!f.adet) e.push("Adet bulunamadı."); if (!f.urun_tipi) e.push("Ürün tipi seçilemedi.");
  if (!f.musteri) e.push(`"${t.musteriMail || "Müşteri"}" ERP'de bulunamadı. Listeden seçin.`);
  else if (!oncekiSiparis(t.proje_adi, b) && !esit(f.musteri, t.musteriMail)) e.push(`Müşteri "${t.musteriMail}" adından ${f.musteri} olarak seçildi, kontrol edin.`);
  return e;
}
export function sacEngel(t: SacTaslak, f: SacFormu, b: Baglam): string[] {
  const e = [...t.uyarilar], o = b.siparisler.find((x) => x.id === f.siparisId);
  if (f.genel) {
    if (!f.siparis) e.push("Ne için sipariş verildiği bulunamadı.");
    // Müşteri adı geçiyorsa müşteri işi olabilir; kendiliğinden genel kullanıma yazılmaz.
    const kelime = new Set(f.siparis.toLocaleUpperCase("tr-TR").split(/[^\p{L}\d]+/u)), m = b.musteriler.find((x) => { const i = x.toLocaleUpperCase("tr-TR").split(/[^\p{L}\d]+/u)[0]; return i.length > 2 && !["ATÖLYE", "STOK", "PORT", "ONE", "KEY"].includes(i) && kelime.has(i); });
    if (m) e.push(`İş adında müşteri geçiyor (${m}). Kendi atölyeniz için değilse siparişini seçin.`);
    return e;
  }
  if (!f.imalat_no) e.push("İmalat no bulunamadı.");
  if (o && t.excelEmir && o.is_emri_no && !esit(o.is_emri_no, t.excelEmir)) e.push(`Excel'de sipariş no ${t.excelEmir}, siparişin iş emri ${o.is_emri_no}.`);
  if (!o && !f.proje_kodu) e.push("Proje adı bulunamadı."); if (o && Number(o.adet) !== Number(f.adet)) e.push(`Sipariş ${o.adet} adet, sac siparişi ${f.adet || "?"} araç.`);
  if (!o && b.siparisler.filter((x) => esit(x.proje_adi, f.proje_kodu) && x.durum !== "İptal" && numaraUyar(x, f.imalat_no)).length > 1) e.push(`${f.proje_kodu} adıyla birden çok sipariş var. Hangisi olduğunu seçin.`);
  return e;
}

/** Kayıtlı siparişin yalnız boş alanlarını maildeki bilgiyle doldurur. Dolu alan değişmez, farklıysa haber verilir. */
export async function siparisDoldur(o: Siparis & { mail_id?: string | null; aciklama?: string | null }, f: SiparisFormu, t: SiparisTaslak, mail: Mail): Promise<{ ok: boolean; mesaj: string[] }> {
  const y: Record<string, unknown> = {}, yazilan: string[] = [], fark: string[] = [], ad = o.proje_adi || o.is_emri_no || o.siparis_no;
  const bak = (k: keyof Siparis | "aciklama", baslik: string, v: string | number, goster: string | number = v) => { if (!dolu(v)) return; const e = o[k]; if (!dolu(e) || (k === "adet" && !Number(e))) { y[k] = v; yazilan.push(`${baslik} ${goster}`); } else if (k !== "aciklama" && !esit(e, v)) fark.push(`${baslik} kayıtta ${/^\d{4}-\d\d-\d\d$/.test(String(e)) ? gunAy(String(e)) : e}, mailde ${goster}`); };
  bak("is_emri_no", "iş emri no", f.is_emri_no); bak("proje_adi", "proje", t.proje_adi); bak("adet", "adet", t.adet || ""); bak("ulke", "ülke", t.ulke); if (!dolu(o.urun_tipi)) bak("urun_tipi", "ürün tipi", f.urun_tipi);
  bak("siparis_tarihi", "sipariş tarihi", t.siparis_tarihi, t.siparis_tarihi && gunAy(t.siparis_tarihi)); bak("termin_tarihi", "termin", f.termin_tarihi, f.termin_tarihi && gunAy(f.termin_tarihi)); bak("aciklama", "açıklama", f.aciklama);
  const m = await mailKaydet(mail, "siparis"); if (m.hata) return { ok: false, mesaj: ["Mail kaydedilemedi: " + m.hata] };
  if (!o.mail_id) y.mail_id = m.id;
  if (Object.keys(y).length) { const { error } = await supabase.from("customer_orders").update(y).eq("id", o.id); if (error) return { ok: false, mesaj: ["Boş alanlar doldurulamadı: " + error.message] }; }
  const not = await terminiYay(o.id, String(y.termin_tarihi || ""));
  return { ok: true, mesaj: [`${ad} zaten kayıtlı, yeni sipariş açılmadı.`, yazilan.length ? "Boş alanlar dolduruldu: " + yazilan.join(", ") + "." : "Mailde yazan alanlarda boşluk yoktu.", ...(fark.length ? ["Farklı olanlar değiştirilmedi: " + fark.join("; ") + "."] : []), ...not, ...(await bekleyenSacBagla(o.id))] };
}
/** Sonradan yazılan termin, termini boş açılmış proje siparişine de geçer. */
export async function terminiYay(siparisId: string, termin: string): Promise<string[]> {
  if (!termin) return [];
  const { error } = await supabase.from("project_orders").update({ termin_tarihi: termin }).eq("customer_order_id", siparisId).is("termin_tarihi", null);
  return error ? ["Termin proje siparişine yazılamadı: " + error.message] : [];
}
/** Aynı imalat numaralı, kilosu da aynı (veya boş) sac kaydı: yeni kayıt açılmaz, boş alanları doldurulur. */
export function kayitliSac(f: SacFormu, b: Baglam, mail?: Mail): SacKaydi | undefined {
  const l = ayniSac(f, b), top = KG_ALAN.reduce((t, k) => t + sayi(f.kilo[k]), 0);
  if (f.genel) {
    // Aynı iş aylar sonra yeniden sipariş edilebilir; yalnız aynı mail ya da aynı günün aynı kilosu "zaten kayıtlı" sayılır.
    const id = mail && b.mailler.find((m) => m.kimlik === mail.kimlik)?.id;
    return b.sac.find((s) => id && s.mail_id === id) || l.find((s) => s.mail_tarihi === mail?.tarih && Math.abs(Number(s.toplam_kg) - top) <= 2);
  }
  return l.length === 1 && (!Number(l[0].toplam_kg) || Math.abs(Number(l[0].toplam_kg) - top) <= 2) ? l[0] : undefined;
}
export async function sacDoldur(s: SacKaydi, f: SacFormu, mail: Mail, b: Baglam): Promise<{ ok: boolean; mesaj: string[] }> {
  const o = b.siparisler.find((x) => x.id === (s.customer_order_id || f.siparisId)), y: Record<string, unknown> = {}, yazilan: string[] = [], bak = (k: string, baslik: string, v: unknown) => { if (dolu(v) && !dolu((s as any)[k])) { y[k] = v; if (baslik) yazilan.push(baslik); } };
  bak("mail_tarihi", "mail tarihi", mail.tarih); bak("musteri", "müşteri", f.musteri); bak("siparis", "açıklama", f.siparis); bak("arac_adedi", "araç adedi", Number(f.adet) || ""); bak("proje_kodu", "", f.proje_kodu);
  if (!Number(s.toplam_kg)) { KG_ALAN.forEach((k) => { if (sayi(f.kilo[k])) y[k] = sayi(f.kilo[k]); }); y.toplam_kg = Math.round(KG_ALAN.reduce((t, k) => t + sayi(f.kilo[k]), 0) * 100) / 100; yazilan.push("kilolar"); }
  if (o && !s.customer_order_id && numaraUyar(o, s.imalat_no)) { y.customer_order_id = o.id; yazilan.push("bağlı sipariş"); }
  if (o) bak("is_emri_no", "iş emri no", o.is_emri_no);
  const m = await mailKaydet(mail, "sac"); if (m.hata) return { ok: false, mesaj: ["Mail kaydedilemedi: " + m.hata] };
  if (!s.mail_id) y.mail_id = m.id;
  if (Object.keys(y).length) { const { error } = await supabase.from("sac_siparisleri").update(y).eq("id", s.id); if (error) return { ok: false, mesaj: ["Boş alanlar doldurulamadı: " + error.message] }; }
  let not: string[] = [];
  if (o && (s.customer_order_id || y.customer_order_id)) { const a = await supabase.from("production_tracking").select("id").eq("customer_order_id", o.id).limit(1); not = await siparisiTamamla(o, { ...s, ...y } as SacKaydi, !a.error && !(a.data || []).length, undefined, f.ulke); }
  return { ok: true, mesaj: [`${f.genel ? f.siparis : f.imalat_no} sac siparişi zaten kayıtlı, yeniden eklenmedi.`, yazilan.length ? "Boş alanlar dolduruldu: " + yazilan.join(", ") + "." : "Sac siparişinde boş alan yoktu.", ...(f.genel || s.customer_order_id || y.customer_order_id ? [] : ["Bu imalat numarasına uyan sipariş bulunamadı, bağlanmayı bekliyor."]), ...not] };
}
/** Aynı imalat numarasıyla (genel kullanımda aynı iş adıyla) daha önce kaydedilmiş sac siparişi. */
export const ayniSac = (f: Pick<SacFormu, "genel" | "imalat_no" | "siparis">, b: Baglam) => (f.genel ? b.sac.filter((s) => s.kullanim === "genel" && esit(s.siparis, f.siparis)) : f.imalat_no ? b.sac.filter((s) => esit(s.imalat_no, f.imalat_no)) : []);

async function mailKaydet(m: Mail, tur: "siparis" | "sac"): Promise<{ id?: string; hata?: string }> {
  const v = await supabase.from("mail_kayitlari").select("id").eq("kimlik", m.kimlik).maybeSingle();
  if (v.error) return { hata: v.error.message };
  if (v.data) return { id: v.data.id };
  const { data, error } = await supabase.from("mail_kayitlari").insert({ kimlik: m.kimlik, tur, konu: m.konu, gonderen: m.gonderen, gonderen_adres: m.gonderenAdres, mail_tarihi: m.tarih || null, metin: m.metin.replace(/\n\s*\n\s*\n+/g, "\n\n").trim().slice(0, 20000), ekler: m.ekler.filter((e) => !e.gomulu).map((e) => e.ad) }).select("id");
  return error ? { hata: error.message } : { id: data?.[0]?.id };
}

/** Sac siparişinin bilgilerini müşteri siparişine işler. Dolu alanların üzerine yazmaz. */
async function siparisiTamamla(o: Siparis, s: SacKaydi, projeAc: boolean, eskiToplam?: number, ulke = ""): Promise<string[]> {
  const not: string[] = [], y: Record<string, unknown> = {}, ilk = String(s.imalat_no || "").split("-")[0], adetTam = Number(s.arac_adedi) === Number(o.adet), kiloVar = KG_ALAN.some((k) => Number(o[k]) > 0) || Number(o.toplam_kg) > 0;
  // Güncel liste eskisinin yerine yazıldıysa ve siparişteki kilo eski listeden geldiyse o da yenilenir.
  const yenile = eskiToplam !== undefined && Math.abs(Number(o.toplam_kg || 0) - eskiToplam) < 1;
  if (!adetTam) not.push(`Sac siparişi ${s.arac_adedi ?? "?"} araç, sipariş ${o.adet} adet. İmalat numaraları ve araç kayıtları kendiliğinden açılmadı.`);
  let no = o.siparis_no;
  if (adetTam && imalatNoGecerliMi(ilk) && !imalatNoGecerliMi(o.siparis_no)) { y.siparis_no = ilk; no = ilk; }
  if (!o.sac_kesim_talep_tarihi && s.mail_tarihi) y.sac_kesim_talep_tarihi = s.mail_tarihi;
  if (!kiloVar || yenile) { KG_ALAN.forEach((k) => { if (yenile || Number(s[k]) > 0) y[k] = s[k] ?? null; }); y.toplam_kg = s.toplam_kg; }
  else if (Math.abs(Number(o.toplam_kg || 0) - Number(s.toplam_kg || 0)) > 2) not.push(`Siparişte önceden ${Number(o.toplam_kg || 0).toLocaleString("tr-TR")} kg yazıyordu, değiştirilmedi.`);
  if (!dolu(o.ulke) && ulke) y.ulke = ulke;
  if (Object.keys(y).length) {
    const { error } = await supabase.from("customer_orders").update(y).eq("id", o.id);
    if (error) return [...not, "Siparişe işlenemedi: " + error.message];
    not.push("Siparişe yazıldı: " + [y.siparis_no && `imalat no ${s.imalat_no}`, y.toplam_kg && `${Number(y.toplam_kg).toLocaleString("tr-TR")} kg`, y.sac_kesim_talep_tarihi && `sac kesim talebi ${gunAy(String(y.sac_kesim_talep_tarihi))}`, y.ulke && `ülke ${y.ulke}`].filter(Boolean).join(", ") + ".");
  }
  if (!adetTam || !projeAc) return not;
  const p = await supabase.from("project_orders").select("id").eq("customer_order_id", o.id);
  if (p.error) return [...not, "Proje siparişi okunamadı: " + p.error.message];
  if (!(p.data || []).length) {
    const kg = (k: keyof Kilolar) => Number(s[k]) || 0;
    const { error } = await supabase.from("project_orders").insert({ customer_order_id: o.id, proje_siparis_tarihi: s.mail_tarihi, termin_tarihi: o.termin_tarihi || null, proje_adi: o.proje_adi || s.proje_kodu || "", urun_tipi: o.urun_tipi, urun_adeti: o.adet, siyah_sac_kg: kg("siyah_sac_kg"), hardox_kg: kg("hardox_kg"), mc700_strenx_kg: kg("mc700_strenx_kg"), aluminyum_kg: kg("aluminyum_kg"), crni_kg: kg("crni_kg"), talasli_imalat_kg: 0, toplam_malzeme_kg: Number(s.toplam_kg) || 0, musteri_adi: o.musteri, tamamlanma_yuzdesi: 0, satin_alma_yapildi: false });
    if (error) return [...not, "Proje siparişi açılamadı: " + error.message];
    not.push("Proje siparişi açıldı.");
  }
  const h = await birimleriSenkronla({ id: o.id, adet: Number(o.adet) || 0, siparis_no: no });
  return [...not, h ? "Araç kayıtları açılamadı: " + h : `${o.adet} araç "Beklemede" olarak hazır${no && imalatNoGecerliMi(no) ? ` (${s.imalat_no})` : ""}.`];
}

/** Siparişi açılmayı bekleyen sac siparişlerini bu siparişe bağlar. Elle girilen siparişte de çağrılır. */
export async function bekleyenSacBagla(siparisId: string): Promise<string[]> {
  const o = await supabase.from("customer_orders").select("*").eq("id", siparisId).maybeSingle();
  if (o.error || !o.data?.proje_adi) return [];
  const s = await supabase.from("sac_siparisleri").select("*").is("customer_order_id", null).not("proje_kodu", "is", null);
  if (s.error) return ["Bekleyen sac siparişleri okunamadı: " + s.error.message];
  const not: string[] = [];
  for (const x of (s.data || []).filter((k: any) => esit(k.proje_kodu, o.data.proje_adi) && numaraUyar(o.data, k.imalat_no))) not.push(...(await sacBagla(x, o.data, true)));
  return not;
}
export async function sacBagla(s: SacKaydi, o: Siparis, projeAc: boolean): Promise<string[]> {
  const { error } = await supabase.from("sac_siparisleri").update({ customer_order_id: o.id, is_emri_no: o.is_emri_no }).eq("id", s.id);
  if (error) return ["Sac siparişi bağlanamadı: " + error.message];
  return [`Sac siparişi ${o.proje_adi || o.siparis_no} siparişine bağlandı.`, ...(await siparisiTamamla(o, s, projeAc))];
}

export async function siparisKaydet(f: SiparisFormu, mail: Mail): Promise<{ ok: boolean; mesaj: string[] }> {
  const no = f.is_emri_no.trim(), adet = Number(f.adet) || 0, hata = (m: string) => ({ ok: false, mesaj: [m] });
  if (!no) return hata("İş emri no yazın."); if (!f.proje_adi.trim()) return hata("Proje adını yazın. Sac siparişi bu adla bağlanır.");
  if (!f.musteri.trim()) return hata("Müşteri seçin."); if (!f.urun_tipi) return hata("Ürün tipi seçin."); if (adet < 1) return hata("Adet en az 1 olmalı.");
  const v = await supabase.from("customer_orders").select("id, siparis_no, is_emri_no, proje_adi").eq("is_emri_no", no);
  if (v.error) return hata("Sipariş kontrol edilemedi: " + v.error.message);
  if ((v.data || []).length) return hata(`${no} numaralı iş emri zaten kayıtlı (${v.data![0].proje_adi || v.data![0].siparis_no}).`);
  const m = await mailKaydet(mail, "siparis"); if (m.hata) return hata("Mail kaydedilemedi: " + m.hata);
  // İmalat numarası sac siparişiyle gelir; o zamana kadar sipariş no olarak iş emri no durur (elle girişteki kural).
  const { data, error } = await supabase.from("customer_orders").insert({ is_emri_no: no, siparis_no: no, musteri: f.musteri.trim(), ulke: f.ulke.trim() || null, ms: f.ms || null, proje_adi: f.proje_adi.trim(), urun_tipi: f.urun_tipi, adet, siparis_tarihi: f.siparis_tarihi || null, termin_tarihi: f.termin_tarihi || null, aciklama: f.aciklama.trim(), durum: "Aktif", mail_id: m.id }).select("id");
  if (error || !data?.[0]) return hata("Sipariş kaydedilemedi: " + (error?.message || "kimlik alınamadı"));
  return { ok: true, mesaj: [`${f.proje_adi} siparişi açıldı: ${[no, f.musteri, f.urun_tipi, `${adet} adet`, `termin ${f.termin_tarihi ? gunAy(f.termin_tarihi) : "boş"}`].join(", ")}.`, ...(await bekleyenSacBagla(data[0].id))] };
}

export async function sacKaydet(f: SacFormu, mail: Mail, b: Baglam): Promise<{ ok: boolean; mesaj: string[] }> {
  const hata = (m: string) => ({ ok: false, mesaj: [m] }), kilo = Object.fromEntries(KG_ALAN.map((k) => [k, sayi(f.kilo[k])])) as Kilolar, toplam = kiloToplam(kilo), o = f.genel ? undefined : b.siparisler.find((x) => x.id === f.siparisId);
  if (f.genel && !f.siparis.trim()) return hata("Ne için sipariş verildiğini yazın.");
  if (!toplam) return hata("Kilo yazın."); if (!o && !f.genel && !f.proje_kodu.trim()) return hata("Proje adını yazın, siparişi ya da Genel kullanım'ı seçin.");
  if (o && !numaraUyar(o, f.imalat_no)) return hata(`${o.proje_adi || "Seçilen"} siparişinin imalat numarası ${o.siparis_no}, bu sac siparişininki ${f.imalat_no || "yazılmamış"}. Farklı üretimler birleştirilmez; yeni siparişi seçin ya da "Sipariş açılmamış, beklesin" deyin.`);
  const im = f.imalat_no.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (f.imalat_no.trim() && !im) return hata("İmalat no 26516 veya 26516-26518 biçiminde olmalı.");
  if (im) {
    const son = Number(im[2] || im[1]); if (son < Number(im[1]) || son - Number(im[1]) > 200) return hata("İmalat no aralığı hatalı.");
    const c = await kullanilanNumaralar(Array.from({ length: son - Number(im[1]) + 1 }, (_, i) => String(Number(im[1]) + i)), o?.id);
    if (c.length) return hata("Bu imalat numaraları başka siparişte kullanılıyor: " + c.join(", "));
  }
  const eski = ayniSac(f, b);
  if (eski.length && !f.ayniKayit) return hata(`${f.genel ? "Bu işe" : "Bu imalat numarasıyla"} kayıtlı sac siparişi var. Ne yapılacağını seçin.`);
  const m = await mailKaydet(mail, "sac"); if (m.hata) return hata("Mail kaydedilemedi: " + m.hata);
  const y = { mail_tarihi: mail.tarih || null, musteri: f.musteri.trim() || null, siparis: f.siparis.trim(), arac_adedi: Number(f.adet) || null, imalat_no: f.imalat_no.trim() || null, ...Object.fromEntries(KG_ALAN.map((k) => [k, kilo[k] || null])), toplam_kg: toplam, proje_kodu: (!f.genel && f.proje_kodu.trim()) || null, ...(f.genel ? { kullanim: "genel", notlar: f.notlar.trim() || null } : {}), is_emri_no: o?.is_emri_no || null, customer_order_id: o?.id || null, mail_id: m.id };
  const r = f.ayniKayit === "yerine" ? await supabase.from("sac_siparisleri").update(y).eq("id", eski.at(-1)!.id).select("*") : await supabase.from("sac_siparisleri").insert(y).select("*");
  if (r.error || !r.data?.[0]) return hata("Sac siparişi kaydedilemedi: " + (r.error?.message || ""));
  const kg = `${toplam.toLocaleString("tr-TR")} kg sac siparişi kaydedildi`;
  if (f.genel) return { ok: true, mesaj: [`Genel kullanıma ${toplam.toLocaleString("tr-TR")} kg kaydedildi: ${f.siparis.trim()}.`, ...(f.notlar.trim() ? [f.notlar.trim() + "."] : []), "Yeri: Kayıtlar > Sac Siparişleri > Genel kullanım."] };
  if (!o) return { ok: true, mesaj: [`${kg}. ${f.proje_kodu} siparişi henüz açılmadığı için bekliyor; sipariş açılınca kendiliğinden bağlanır.`] };
  return { ok: true, mesaj: [`${kg} ve ${o.proje_adi || o.siparis_no} siparişine bağlandı.`, ...(await siparisiTamamla({ ...o }, r.data[0], f.projeSiparisi, f.ayniKayit === "yerine" ? Number(eski.at(-1)!.toplam_kg || 0) : undefined, f.ulke))] };
}
