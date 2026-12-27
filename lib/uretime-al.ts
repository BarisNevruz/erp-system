// Sipariş -> üretim akışı (ERP'lerdeki "planlı -> serbest bırakıldı" mantığı)
//  1) Proje siparişi kaydedilince müşteri siparişinin adedi kadar üretim kaydı "Beklemede" oluşur.
//  2) "Üretime Al" ile kayıt "Üretime Alındı" olur. Üretim girişleri (ilerleme, aşama, planlama,
//     kapasite) yalnızca üretime alınmış kayıtlarla yapılır.
import { supabase } from "@/lib/supabase";
import { tarihMetni } from "@/lib/takvim";

export const DURUM_BEKLEMEDE = "Beklemede";
export const DURUM_URETIME_ALINDI = "Üretime Alındı";

/** Üretime alınmamış sayılan durumlar ("Planlandı" eski kayıtlarla uyum için). */
export { uretimeAlindiMi } from "@/lib/uretime-al-saf";
import { uretimeAlindiMi } from "@/lib/uretime-al-saf";
import { siparisinProjeleri } from "@/lib/proje-siparis";

/** Başlangıç no'dan adet kadar ardışık imalat numarası: 26500 x3 -> 26500, 26501, 26502 */
export function imalatNoSerisi(ilk: string, adet: number): string[] | null {
  const m = String(ilk || "").trim().match(/^\D*(\d+)$/);
  if (!m) return null;
  const baslangic = Number(m[1]);
  if (!Number.isFinite(baslangic)) return null;
  return Array.from({ length: adet }, (_, i) => String(baslangic + i).padStart(m[1].length, "0"));
}

const digits = (s: unknown) => String(s ?? "").replace(/\D/g, "");

/** İş emri numarası (STR..., STOK...) imalat numarası değildir. */
export function imalatNoGecerliMi(no?: string | null): boolean {
  const s = String(no ?? "").trim();
  return !!s && !/^(STR|STOK)/i.test(s) && /^\D*\d+$/.test(s);
}

/** Verilen numaralardan zaten kullanılanları döndürür (rakam karşılaştırması). */
export async function kullanilanNumaralar(numaralar: string[], haricSiparisId?: string): Promise<string[]> {
  if (!numaralar.length) return [];
  const { data } = await supabase.from("production_tracking").select("uretim_no, customer_order_id").not("uretim_no", "is", null);
  const set = new Set(numaralar.map(digits));
  return (data || [])
    .filter((r: any) => set.has(digits(r.uretim_no)) && r.customer_order_id !== haricSiparisId)
    .map((r: any) => String(r.uretim_no));
}

/** Siparişin üretim kayıtlarını adede göre tamamlar (yeni kayıtlar "Beklemede"). Hata metni ya da null döner. */
export async function birimleriSenkronla(order: { id: string; adet: number; siparis_no?: string | null }): Promise<string | null> {
  const adet = Math.max(0, Number(order.adet) || 0);
  const { data: mevcut, error } = await supabase
    .from("production_tracking")
    .select("id, uretim_no, uretim_durumu")
    .eq("customer_order_id", order.id);
  if (error) return "Üretim kayıtları okunamadı: " + error.message;
  const var_ = mevcut || [];

  if (var_.length > adet) {
    const fazla = var_.length - adet;
    const silinebilir = var_.filter((r: any) => !uretimeAlindiMi(r.uretim_durumu));
    if (silinebilir.length < fazla)
      return `Adet ${adet} yapılamaz: ${var_.length - silinebilir.length} kayıt üretime alınmış. Önce Üretim bölümünden kayıtları kaldırın.`;
    const sil = silinebilir
      .sort((a: any, b: any) => String(b.uretim_no || "").localeCompare(String(a.uretim_no || "")))
      .slice(0, fazla)
      .map((r: any) => r.id);
    const { error: e } = await supabase.from("production_tracking").delete().in("id", sil);
    return e ? "Fazla üretim kayıtları silinemedi: " + e.message : null;
  }

  if (var_.length < adet) {
    const eksik = adet - var_.length;
    // İmalat numarası yalnızca sipariş no gerçek bir imalat numarasıysa verilir; değilse numara sonra atanır.
    let numaralar: (string | null)[] = Array(eksik).fill(null);
    if (imalatNoGecerliMi(order.siparis_no)) {
      const seri = imalatNoSerisi(String(order.siparis_no), adet);
      if (seri) {
        const mevcutNo = new Set(var_.map((r: any) => digits(r.uretim_no)).filter(Boolean));
        const yeni = seri.filter((n) => !mevcutNo.has(digits(n))).slice(0, eksik);
        const cakisan = await kullanilanNumaralar(yeni, order.id);
        if (cakisan.length) return "Bu imalat numaraları başka kayıtta kullanılıyor: " + cakisan.join(", ");
        numaralar = [...yeni, ...Array(Math.max(0, eksik - yeni.length)).fill(null)];
      }
    }
    const rows = numaralar.map((no) => ({
      project_id: order.id,
      customer_order_id: order.id,
      uretim_no: no,
      uretim_durumu: DURUM_BEKLEMEDE,
      uretim_yuzdesi: 0,
      son_asama: "",
      sorumlu: "",
      notlar: "",
      baslama_tarihi: null,
      bitis_tarihi: null,
    }));
    const { error: e } = await supabase.from("production_tracking").insert(rows);
    if (e) return "Üretim kayıtları oluşturulamadı: " + e.message;
  }
  return null;
}

/**
 * Siparişin bekleyen üretim kayıtlarını üretime alır. İmalat numarası yoksa başlangıç numarası sorulur.
 * ids verilirse yalnızca o kayıtlar alınır.
 */
export async function uretimeAl(orderId: string, ids?: string[]): Promise<{ ok: boolean; mesaj: string }> {
  const { data, error } = await supabase
    .from("production_tracking")
    .select("id, uretim_no, uretim_durumu")
    .eq("customer_order_id", orderId);
  if (error) return { ok: false, mesaj: "Üretim kayıtları okunamadı: " + error.message };
  let hedef = (data || []).filter((r: any) => !uretimeAlindiMi(r.uretim_durumu) && String(r.uretim_durumu || "").trim().toLocaleLowerCase("tr-TR") !== "iptal");
  if (ids) hedef = hedef.filter((r: any) => ids.includes(r.id));
  if (!hedef.length) return { ok: false, mesaj: "Üretime alınacak bekleyen kayıt yok." };

  // Sıra: müşteri siparişi -> proje siparişi -> üretim. Projesi girilmemiş sipariş üretime alınmaz.
  const { veri: projeler, hata: projeHata } = await siparisinProjeleri(orderId);
  if (projeHata) return { ok: false, mesaj: "Proje siparişi kontrol edilemedi: " + projeHata };
  if (!projeler.length)
    return { ok: false, mesaj: "Bu siparişin proje siparişi girilmemiş. Önce Veri Girişi > Proje Siparişi'nden girin; sonra üretime alınabilir." };
  if (projeler.some((p) => !p.satin_alma_yapildi) && !window.confirm("Bu projede 'Satın almaları yapıldı' işaretli değil. Yine de üretime alınsın mı?"))
    return { ok: false, mesaj: "Üretime alınmadı. Satın alma işaretini Kayıtlar > Proje Siparişleri'nden verebilirsiniz." };

  const numarasiz = hedef.filter((r: any) => !String(r.uretim_no ?? "").trim());
  if (numarasiz.length) {
    const ilk = window.prompt(
      `${numarasiz.length} kaydın imalat numarası yok. Başlangıç imalat numarasını girin (örn. 26500). Sıradaki kayıtlar ardışık numara alır.`
    );
    if (!ilk) return { ok: false, mesaj: "İmalat numarası girilmedi, üretime alınmadı." };
    const seri = imalatNoSerisi(ilk, numarasiz.length);
    if (!seri) return { ok: false, mesaj: "İmalat numarası sayı ile bitmelidir (örn. 26500)." };
    const cakisan = await kullanilanNumaralar(seri, orderId);
    if (cakisan.length) return { ok: false, mesaj: "Bu imalat numaraları başka kayıtta kullanılıyor: " + cakisan.join(", ") };
    for (let i = 0; i < numarasiz.length; i++) {
      const { error: e } = await supabase.from("production_tracking").update({ uretim_no: seri[i] }).eq("id", numarasiz[i].id);
      if (e) return { ok: false, mesaj: "İmalat numarası yazılamadı: " + e.message };
    }
  }

  const bugun = tarihMetni(new Date());
  const { error: e2 } = await supabase
    .from("production_tracking")
    .update({ uretim_durumu: DURUM_URETIME_ALINDI, baslama_tarihi: bugun })
    .in("id", hedef.map((r: any) => r.id));
  if (e2) return { ok: false, mesaj: "Üretime alınamadı: " + e2.message };
  return { ok: true, mesaj: `${hedef.length} kayıt üretime alındı.` };
}
