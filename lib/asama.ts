// Üretim aşamaları: diyagram, ilerleme hesabı ve rapor için ortak mantık.
import { supabase } from "@/lib/supabase";

export const ASAMALAR = [
  "Şase Kanat Montajı",
  "Şase Kanat Kaynağı",
  "Genel Montaj",
  "Genel Kaynak",
  "Aksesuar Montajı",
  "Aksesuar Kaynağı",
  "Taşlama Temizlik",
  "Kumlama",
  "Metalizasyon",
  "Astarlama",
  "Boyama",
  "Konfor Montajı",
  "Sevk",
] as const;

export type AsamaDurum = "Bekliyor" | "Yapıldı" | "Yapılmadı";

export type AsamaKayit = {
  id: string;
  production_id: string;
  uretim_no?: string | null;
  stage_name: string;
  start_date?: string | null;
  end_date?: string | null;
  completed?: boolean | null;
  durum?: string | null;
};

/** Kaydın durumu: durum alanı varsa o, yoksa eski completed alanından. */
export function durumOf(k?: Pick<AsamaKayit, "durum" | "completed"> | null): AsamaDurum {
  if (!k) return "Bekliyor";
  if (k.durum === "Yapıldı" || k.durum === "Yapılmadı" || k.durum === "Bekliyor") return k.durum;
  return k.completed ? "Yapıldı" : "Bekliyor";
}

/** Tıklama sırası: Bekliyor → Yapıldı → Yapılmadı → Bekliyor */
export function sonrakiDurum(d: AsamaDurum): AsamaDurum {
  return d === "Bekliyor" ? "Yapıldı" : d === "Yapıldı" ? "Yapılmadı" : "Bekliyor";
}

function bugun() {
  const d = new Date();
  const p = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export async function asamalariGetir(productionId: string): Promise<{ veri: AsamaKayit[]; hata?: string }> {
  const { data, error } = await supabase
    .from("production_plan_tasks")
    .select("*")
    .eq("production_id", productionId)
    .order("created_at", { ascending: true });
  if (error) return { veri: [], hata: error.message };
  return { veri: (data || []) as AsamaKayit[] };
}

/** Tüm üretimlerin aşama kayıtları (rapor için), 1000'erli sayfalarla. */
export async function tumAsamalariGetir(): Promise<{ veri: AsamaKayit[]; hata?: string }> {
  const hepsi: AsamaKayit[] = [];
  for (let bas = 0; bas < 50000; bas += 1000) {
    const { data, error } = await supabase
      .from("production_plan_tasks")
      .select("*")
      .order("created_at", { ascending: true })
      .range(bas, bas + 999);
    if (error) return { veri: hepsi, hata: error.message };
    const parca = (data || []) as AsamaKayit[];
    hepsi.push(...parca);
    if (parca.length < 1000) break;
  }
  return { veri: hepsi };
}

/**
 * Bir aşamanın durumunu kaydeder ve üretim kaydının yüzde / durum / son aşama alanlarını yeniden hesaplar.
 * İlerleme = (Yapıldı + Yapılmadı) / toplam aşama: "Yapılmadı" işaretlenen aşama artık üretimi bekletmez,
 * ama raporlarda ayrı görünür.
 */
export async function asamaDurumKaydet(
  productionId: string,
  uretimNo: string,
  asama: string,
  durum: AsamaDurum
): Promise<string | null> {
  const { veri: mevcutlar, hata: okuHata } = await asamalariGetir(productionId);
  if (okuHata) return "Aşamalar okunamadı: " + okuHata;
  // Aynı aşamadan birden fazla kayıt olsa bile ekranla aynı kaydı (en yenisini) kullan.
  const mevcut = [...mevcutlar].reverse().find((k) => k.stage_name === asama);
  const kapali = durum !== "Bekliyor";

  if (mevcut) {
    const { error } = await supabase
      .from("production_plan_tasks")
      .update({ durum, completed: durum === "Yapıldı", end_date: kapali ? bugun() : null })
      .eq("id", mevcut.id);
    if (error) return "Aşama güncellenemedi: " + error.message;
  } else {
    const { error } = await supabase.from("production_plan_tasks").insert({
      production_id: productionId,
      uretim_no: uretimNo || "",
      stage_name: asama,
      start_date: bugun(),
      end_date: kapali ? bugun() : null,
      durum,
      completed: durum === "Yapıldı",
    });
    if (error) return "Aşama kaydedilemedi: " + error.message;
  }

  const { veri: guncel, hata: okuHata2 } = await asamalariGetir(productionId);
  if (okuHata2) return "Yüzde hesaplanamadı: " + okuHata2;

  const durumlar = new Map<string, AsamaDurum>();
  guncel.forEach((k) => durumlar.set(k.stage_name, durumOf(k)));
  let kapaliSayi = 0;
  let sonYapilan = "Planlama";
  ASAMALAR.forEach((a) => {
    const d = durumlar.get(a);
    if (d === "Yapıldı" || d === "Yapılmadı") kapaliSayi += 1;
    if (d === "Yapıldı") sonYapilan = a;
  });
  const yuzde = Math.round((kapaliSayi / ASAMALAR.length) * 100);
  const yeniDurum = yuzde >= 100 ? "Tamamlandı" : yuzde > 0 ? "Devam Ediyor" : "Üretime Alındı";

  const { error: uErr } = await supabase
    .from("production_tracking")
    .update({
      uretim_yuzdesi: yuzde,
      uretim_durumu: yeniDurum,
      son_asama: sonYapilan,
      bitis_tarihi: yuzde >= 100 ? bugun() : null,
    })
    .eq("id", productionId);
  if (uErr) return "Üretim kaydı güncellenemedi: " + uErr.message;
  return null;
}


/** Tüm 13 aşamayı Yapıldı yapar; üretim %100, Tamamlandı, son aşama Sevk olur. */
export async function uretimiTamamla(productionId: string, uretimNo: string): Promise<string | null> {
  const { veri: mevcutlar, hata } = await asamalariGetir(productionId);
  if (hata) return "Aşamalar okunamadı: " + hata;
  const bu = bugun();

  const eksikler = ASAMALAR.filter((a) => !mevcutlar.some((k) => k.stage_name === a));
  if (eksikler.length > 0) {
    const { error } = await supabase.from("production_plan_tasks").insert(
      eksikler.map((a) => ({
        production_id: productionId,
        uretim_no: uretimNo || "",
        stage_name: a,
        start_date: bu,
        end_date: bu,
        durum: "Yapıldı",
        completed: true,
      }))
    );
    if (error) return "Aşamalar eklenemedi: " + error.message;
  }

  const guncellenecek = mevcutlar.filter((k) => durumOf(k) !== "Yapıldı");
  for (const k of guncellenecek) {
    const { error } = await supabase
      .from("production_plan_tasks")
      .update({ durum: "Yapıldı", completed: true, end_date: k.end_date || bu })
      .eq("id", k.id);
    if (error) return "Aşama güncellenemedi: " + error.message;
  }

  const { error: uErr } = await supabase
    .from("production_tracking")
    .update({
      uretim_yuzdesi: 100,
      uretim_durumu: "Tamamlandı",
      son_asama: "Sevk",
      bitis_tarihi: bu,
    })
    .eq("id", productionId);
  if (uErr) return "Üretim kaydı güncellenemedi: " + uErr.message;
  return null;
}
