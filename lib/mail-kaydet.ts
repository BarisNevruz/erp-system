// Mailden okunan siparişi ve sac siparişini kaydeder. Elle girişle aynı yolu izler: sipariş > proje siparişi > "Beklemede" araçlar.
import { supabase } from "@/lib/supabase";
import { hepsiniGetir } from "@/lib/hepsini-getir";
import { birimleriSenkronla, imalatNoGecerliMi, kullanilanNumaralar } from "@/lib/uretime-al";
import { KG_ALAN, gunAy, kiloToplam, sade, type Kilolar, type SacTaslak, type SiparisTaslak } from "@/lib/mail-ayristir";
import type { Mail } from "@/lib/msg-oku";

export type Siparis = { id: string; siparis_no: string | null; is_emri_no: string | null; musteri: string | null; proje_adi: string | null; urun_tipi: string | null; adet: number | null; ulke: string | null; ms: string | null; termin_tarihi: string | null; siparis_tarihi: string | null; toplam_kg: number | null; sac_kesim_talep_tarihi: string | null; durum?: string | null } & Partial<Record<keyof Kilolar, number | null>>;
export type SacKaydi = { id: string; mail_tarihi: string | null; musteri: string | null; siparis: string | null; arac_adedi: number | null; imalat_no: string | null; toplam_kg: number | null; customer_order_id: string | null; proje_kodu?: string | null; mail_id?: string | null } & Partial<Record<keyof Kilolar, number | null>>;
export type Baglam = { siparisler: Siparis[]; sac: SacKaydi[]; mailler: { id: string; kimlik: string; tur: string }[]; urunTipleri: string[]; musteriler: string[] };
export type SiparisFormu = { is_emri_no: string; proje_adi: string; musteri: string; ulke: string; ms: string; urun_tipi: string; adet: string; siparis_tarihi: string; termin_tarihi: string; aciklama: string };
export type SacFormu = { proje_kodu: string; musteri: string; siparis: string; adet: string; imalat_no: string; kilo: Record<keyof Kilolar, string>; siparisId: string; projeSiparisi: boolean; /** Siparişte termin yoksa burada sorulur */ termin: string; ayniKayit: "" | "ayri" | "yerine" };

const esit = (a: unknown, b: unknown) => sade(String(a ?? "")).replace(/\s/g, "") === sade(String(b ?? "")).replace(/\s/g, "") && !!String(a ?? "").trim();
export const sayi = (s: string) => Number(String(s || "0").replace(",", ".")) || 0;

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
export function sacFormu(t: SacTaslak, b: Baglam): SacFormu {
  const o = siparisBul(t.proje_adi, t.imalat_no, b);
  return { proje_kodu: t.proje_adi, musteri: o?.musteri || musteriBul(t.proje_adi, t.musteriMail, b), siparis: `${t.adet || ""}x ${t.urun}${t.proje_adi ? ` (${t.proje_adi})` : ""}`.trim(), adet: t.adet ? String(t.adet) : "", imalat_no: t.imalat_no, kilo: Object.fromEntries(KG_ALAN.map((k) => [k, t.kilo[k] ? String(t.kilo[k]) : ""])) as SacFormu["kilo"], siparisId: o?.id || "", projeSiparisi: true, termin: "", ayniKayit: "" };
}
export const ayniIsEmri = (no: string, b: Baglam) => b.siparisler.find((o) => esit(o.is_emri_no, no));
/** Aynı imalat numarasıyla daha önce kaydedilmiş sac siparişi. */
export const ayniSac = (imalat: string, b: Baglam) => (imalat ? b.sac.filter((s) => esit(s.imalat_no, imalat)) : []);

async function mailKaydet(m: Mail, tur: "siparis" | "sac"): Promise<{ id?: string; hata?: string }> {
  const v = await supabase.from("mail_kayitlari").select("id").eq("kimlik", m.kimlik).maybeSingle();
  if (v.error) return { hata: v.error.message };
  if (v.data) return { id: v.data.id };
  const { data, error } = await supabase.from("mail_kayitlari").insert({ kimlik: m.kimlik, tur, konu: m.konu, gonderen: m.gonderen, gonderen_adres: m.gonderenAdres, mail_tarihi: m.tarih || null, metin: m.metin.replace(/\n\s*\n\s*\n+/g, "\n\n").trim().slice(0, 20000), ekler: m.ekler.filter((e) => !e.gomulu).map((e) => e.ad) }).select("id");
  return error ? { hata: error.message } : { id: data?.[0]?.id };
}

/** Sac siparişinin bilgilerini müşteri siparişine işler. Dolu alanların üzerine yazmaz. */
async function siparisiTamamla(o: Siparis, s: SacKaydi, projeAc: boolean, eskiToplam?: number): Promise<string[]> {
  const not: string[] = [], y: Record<string, unknown> = {}, ilk = String(s.imalat_no || "").split("-")[0], adetTam = Number(s.arac_adedi) === Number(o.adet), kiloVar = KG_ALAN.some((k) => Number(o[k]) > 0) || Number(o.toplam_kg) > 0;
  // Güncel liste eskisinin yerine yazıldıysa ve siparişteki kilo eski listeden geldiyse o da yenilenir.
  const yenile = eskiToplam !== undefined && Math.abs(Number(o.toplam_kg || 0) - eskiToplam) < 1;
  if (!adetTam) not.push(`Sac siparişi ${s.arac_adedi ?? "?"} araç, sipariş ${o.adet} adet. İmalat numaraları ve araç kayıtları kendiliğinden açılmadı.`);
  let no = o.siparis_no;
  if (adetTam && imalatNoGecerliMi(ilk) && !imalatNoGecerliMi(o.siparis_no)) { y.siparis_no = ilk; no = ilk; }
  if (!o.sac_kesim_talep_tarihi && s.mail_tarihi) y.sac_kesim_talep_tarihi = s.mail_tarihi;
  if (!kiloVar || yenile) { KG_ALAN.forEach((k) => { if (yenile || Number(s[k]) > 0) y[k] = s[k] ?? null; }); y.toplam_kg = s.toplam_kg; }
  else if (Math.abs(Number(o.toplam_kg || 0) - Number(s.toplam_kg || 0)) > 2) not.push(`Siparişte önceden ${Number(o.toplam_kg || 0).toLocaleString("tr-TR")} kg yazıyordu, değiştirilmedi.`);
  if (Object.keys(y).length) { const { error } = await supabase.from("customer_orders").update(y).eq("id", o.id); if (error) return [...not, "Siparişe işlenemedi: " + error.message]; }
  if (!adetTam || !projeAc) return not;
  const p = await supabase.from("project_orders").select("id").eq("customer_order_id", o.id);
  if (p.error) return [...not, "Proje siparişi okunamadı: " + p.error.message];
  if (!(p.data || []).length) {
    if (!o.termin_tarihi) return [...not, "Siparişte termin tarihi yok; proje siparişi ve araç kayıtları açılmadı. Termini siparişe yazıp Veri Girişi > Proje Siparişi'nden açın."];
    const kg = (k: keyof Kilolar) => Number(s[k]) || 0;
    const { error } = await supabase.from("project_orders").insert({ customer_order_id: o.id, proje_siparis_tarihi: s.mail_tarihi, termin_tarihi: o.termin_tarihi, proje_adi: o.proje_adi || s.proje_kodu || "", urun_tipi: o.urun_tipi, urun_adeti: o.adet, siyah_sac_kg: kg("siyah_sac_kg"), hardox_kg: kg("hardox_kg"), mc700_strenx_kg: kg("mc700_strenx_kg"), aluminyum_kg: kg("aluminyum_kg"), crni_kg: kg("crni_kg"), talasli_imalat_kg: 0, toplam_malzeme_kg: Number(s.toplam_kg) || 0, musteri_adi: o.musteri, tamamlanma_yuzdesi: 0, satin_alma_yapildi: false });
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
  return { ok: true, mesaj: [`${f.proje_adi} siparişi açıldı (${no}, ${adet} adet).`, ...(await bekleyenSacBagla(data[0].id))] };
}

export async function sacKaydet(f: SacFormu, mail: Mail, b: Baglam): Promise<{ ok: boolean; mesaj: string[] }> {
  const hata = (m: string) => ({ ok: false, mesaj: [m] }), kilo = Object.fromEntries(KG_ALAN.map((k) => [k, sayi(f.kilo[k])])) as Kilolar, toplam = kiloToplam(kilo), o = b.siparisler.find((x) => x.id === f.siparisId);
  if (!toplam) return hata("Kilo yazın."); if (!o && !f.proje_kodu.trim()) return hata("Proje adını yazın ya da siparişi seçin.");
  if (o && !numaraUyar(o, f.imalat_no)) return hata(`${o.proje_adi || "Seçilen"} siparişinin imalat numarası ${o.siparis_no}, bu sac siparişininki ${f.imalat_no || "yazılmamış"}. Farklı üretimler birleştirilmez; yeni siparişi seçin ya da "Sipariş açılmamış, beklesin" deyin.`);
  const im = f.imalat_no.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/);
  if (f.imalat_no.trim() && !im) return hata("İmalat no 26516 veya 26516-26518 biçiminde olmalı.");
  if (im) {
    const son = Number(im[2] || im[1]); if (son < Number(im[1]) || son - Number(im[1]) > 200) return hata("İmalat no aralığı hatalı.");
    const c = await kullanilanNumaralar(Array.from({ length: son - Number(im[1]) + 1 }, (_, i) => String(Number(im[1]) + i)), o?.id);
    if (c.length) return hata("Bu imalat numaraları başka siparişte kullanılıyor: " + c.join(", "));
  }
  const eski = ayniSac(f.imalat_no, b), termin = o && !o.termin_tarihi && f.termin ? f.termin : "";
  if (eski.length && !f.ayniKayit) return hata("Bu imalat numarasıyla sac siparişi var. Ne yapılacağını seçin.");
  const m = await mailKaydet(mail, "sac"); if (m.hata) return hata("Mail kaydedilemedi: " + m.hata);
  const y = { mail_tarihi: mail.tarih || null, musteri: f.musteri.trim() || null, siparis: f.siparis.trim(), arac_adedi: Number(f.adet) || null, imalat_no: f.imalat_no.trim() || null, ...Object.fromEntries(KG_ALAN.map((k) => [k, kilo[k] || null])), toplam_kg: toplam, proje_kodu: f.proje_kodu.trim() || null, is_emri_no: o?.is_emri_no || null, customer_order_id: o?.id || null, mail_id: m.id };
  const r = f.ayniKayit === "yerine" ? await supabase.from("sac_siparisleri").update(y).eq("id", eski.at(-1)!.id).select("*") : await supabase.from("sac_siparisleri").insert(y).select("*");
  if (r.error || !r.data?.[0]) return hata("Sac siparişi kaydedilemedi: " + (r.error?.message || ""));
  if (o && termin) { const t = await supabase.from("customer_orders").update({ termin_tarihi: termin }).eq("id", o.id); if (t.error) return hata("Sac siparişi kaydedildi ama termin siparişe yazılamadı: " + t.error.message); }
  const kg = `${toplam.toLocaleString("tr-TR")} kg sac siparişi kaydedildi`;
  if (!o) return { ok: true, mesaj: [`${kg}. ${f.proje_kodu} siparişi henüz açılmadığı için bekliyor; sipariş açılınca kendiliğinden bağlanır.`] };
  return { ok: true, mesaj: [`${kg} ve ${o.proje_adi || o.siparis_no} siparişine bağlandı.`, ...(await siparisiTamamla({ ...o, termin_tarihi: o.termin_tarihi || termin || null }, r.data[0], f.projeSiparisi, f.ayniKayit === "yerine" ? Number(eski.at(-1)!.toplam_kg || 0) : undefined))] };
}
