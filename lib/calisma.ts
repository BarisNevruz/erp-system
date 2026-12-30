// İşi kim, hangi araçta, hangi aşamada, kaç saat yaptı: bütün giriş ekranlarının ortak kuralları.
// Saatler veritabanında kendiliğinden production_assignments tablosuna işlenir; adam-saat yalnız oradan toplanır.
import { supabase } from "@/lib/supabase";
import { ASAMALAR } from "@/lib/asama";
import { kisiDegeriniAyir } from "@/lib/kisi";
import { uretimeAlindiMi } from "@/lib/uretime-al-saf";

export type Calisma = { production_id: string; stage_name: string; kisiler: string; saat: string };
export type IsSecenek = { id: string; uretim_no: string; ad: string; son_asama: string };
export const bosCalisma = (): Calisma => ({ production_id: "", stage_name: "", kisiler: "", saat: "" });
export const CALISMA_ASAMALARI: string[] = ["Planlama", ...ASAMALAR];
export const saatYaz = (n: number) => n.toLocaleString("tr-TR", { maximumFractionDigits: 2 });
export const saatOku = (s: string | number | null | undefined) => Number(String(s ?? "").trim().replace(",", ".")) || 0;
export const adamSaat = (c: Calisma) => kisiDegeriniAyir(c.kisiler).length * saatOku(c.saat);

/** Supabase bir seferde en çok 1000 satır verir; hepsi sayfa sayfa okunur. */
export async function hepsiniGetir(sorgu: (bas: number, son: number) => PromiseLike<{ data: any; error: { message: string } | null }>): Promise<{ data: any[]; error: { message: string } | null }> {
  const hepsi: any[] = [];
  for (let bas = 0; bas < 200000; bas += 1000) {
    const { data, error } = await sorgu(bas, bas + 999);
    if (error) return { data: hepsi, error };
    hepsi.push(...(data || []));
    if ((data || []).length < 1000) break;
  }
  return { data: hepsi, error: null };
}

/** Üretime alınmış araçlar, "26408 · müşteri · proje" adıyla. */
export async function isleriGetir(): Promise<{ veri: IsSecenek[]; hata?: string }> {
  const [u, s] = await Promise.all([
    hepsiniGetir((a, b) => supabase.from("production_tracking").select("id, uretim_no, uretim_durumu, son_asama, customer_order_id").order("uretim_no", { ascending: false }).order("id", { ascending: true }).range(a, b)),
    hepsiniGetir((a, b) => supabase.from("customer_orders").select("id, musteri, proje_adi").order("id", { ascending: true }).range(a, b)),
  ]);
  if (u.error || s.error) return { veri: [], hata: (u.error || s.error)!.message };
  const m = new Map(s.data.map((x) => [x.id, x]));
  return { veri: u.data.filter((x) => uretimeAlindiMi(x.uretim_durumu)).map((x) => { const o = m.get(x.customer_order_id); return { id: x.id, uretim_no: x.uretim_no || "", son_asama: x.son_asama || "", ad: [x.uretim_no || "-", o?.musteri, o?.proje_adi].filter(Boolean).join(" · ") }; }) };
}

/** Kaydı durduran hata. Boş alan serbesttir; kişi ve saat birlikte girilir. */
export function calismaHatasi(c: Calisma): string {
  const kisi = kisiDegeriniAyir(c.kisiler).length, saat = saatOku(c.saat);
  if (c.saat.trim() && !(saat > 0 && saat <= 24)) return "Kişi başı saat 0'dan büyük, en çok 24 olmalı.";
  if (saat && !kisi) return "Saat girilmiş ama yapan kişi seçilmemiş.";
  if (kisi && !saat) return "Yapan kişi seçilmiş ama kişi başı saat girilmemiş.";
  return "";
}

/** Aynı iş iki ekrandan girilirse ya da bir kişinin günü 16 saati geçerse sorulacak uyarı. */
export async function calismaUyarisi(tarih: string, liste: Calisma[], haric?: { alan: "faaliyet_id" | "alan_kaydi_id"; id: string }): Promise<{ uyari: string; hata?: string }> {
  const dolu = liste.filter((c) => adamSaat(c) > 0);
  if (!dolu.length) return { uyari: "" };
  const { data, error } = await hepsiniGetir((a, b) => supabase.from("production_assignments").select("*, production_workers(full_name, name)").eq("work_date", tarih).order("id", { ascending: true }).range(a, b));
  if (error) return { uyari: "", hata: error.message };
  const toplam = new Map<string, number>(), is = new Map<string, number>(), uyari: string[] = [];
  data.filter((x) => Number(x.actual_hours) > 0 && !(haric && x[haric.alan] === haric.id)).forEach((x) => {
    const ad = x.production_workers?.full_name || x.production_workers?.name || "", s = Number(x.actual_hours);
    toplam.set(ad, (toplam.get(ad) || 0) + s);
    const k = [ad, x.production_id || "", x.stage_name || ""].join("|"); is.set(k, (is.get(k) || 0) + s);
  });
  dolu.forEach((c) => kisiDegeriniAyir(c.kisiler).forEach((ad) => {
    const k = [ad, c.production_id || "", c.stage_name || ""].join("|");
    if (is.get(k)) uyari.push(`${ad}: bu gün aynı iş için ${saatYaz(is.get(k)!)} saat zaten girilmiş.`);
    is.set(k, (is.get(k) || 0) + saatOku(c.saat)); toplam.set(ad, (toplam.get(ad) || 0) + saatOku(c.saat));
  }));
  new Set(dolu.flatMap((c) => kisiDegeriniAyir(c.kisiler))).forEach((ad) => { if (toplam.get(ad)! > 16) uyari.push(`${ad}: günlük toplam ${saatYaz(toplam.get(ad)!)} saat oluyor.`); });
  return { uyari: uyari.join("\n") };
}

export const calismaAlanlari = (c: Calisma, isler: IsSecenek[]) => ({
  production_id: c.production_id || null,
  uretim_no: isler.find((x) => x.id === c.production_id)?.uretim_no || null,
  stage_name: c.stage_name || null,
  worker_names: kisiDegeriniAyir(c.kisiler),
  kisi_saati: saatOku(c.saat) || null,
});

/** Faaliyetleri o günün son madde numarasından devam ederek kaydeder. */
export async function faaliyetKaydet(tarih: string, satirlar: { metin: string; calisma: Calisma }[], isler: IsSecenek[]): Promise<{ ilk: number; son: number; hata?: string }> {
  const { data, error } = await supabase.from("daily_activities").select("item_no").eq("activity_date", tarih);
  if (error) return { ilk: 0, son: 0, hata: error.message };
  const no = Math.max(0, ...(data || []).map((r: any) => Number(r.item_no || 0)));
  const { error: e2 } = await supabase.from("daily_activities").insert(satirlar.map((s, i) => ({ activity_date: tarih, item_no: no + i + 1, activity_text: s.metin.trim(), created_by: "Barış Nevruz", ...calismaAlanlari(s.calisma, isler) })));
  return { ilk: no + 1, son: no + satirlar.length, hata: e2?.message };
}

export type FaaliyetKaydi = { id: string; activity_date: string; item_no: number; activity_text: string; created_by?: string; production_id?: string | null; uretim_no?: string | null; stage_name?: string | null; worker_names?: string[] | null; kisi_saati?: number | null };
export const kayitAdamSaat = (k: { worker_names?: string[] | null; kisi_saati?: number | null }) => (k.worker_names || []).length * Number(k.kisi_saati || 0);
/** WhatsApp raporundaki madde satırı. */
export function faaliyetSatiri(k: FaaliyetKaydi) {
  const is = [k.uretim_no, k.stage_name].filter(Boolean).join(" · "), n = (k.worker_names || []).length;
  return `Madde ${k.item_no}: ${k.activity_text}${is ? ` [${is}]` : ""}${n ? ` (${k.worker_names!.join(", ")}${k.kisi_saati ? `; ${n} kişi x ${saatYaz(Number(k.kisi_saati))} saat = ${saatYaz(kayitAdamSaat(k))} adam-saat` : ""})` : ""}`;
}
