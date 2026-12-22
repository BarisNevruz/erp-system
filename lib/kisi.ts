// Kişi (personel) listesi: Ayarlar > Kişi Listesi ile Üretim Personelleri aynı tabloyu (production_workers) kullanır.
import { supabase } from "@/lib/supabase";

export type Kisi = {
  id: string;
  ad: string;
  birim: string;
  aktif: boolean;
  beyaz: boolean;
  mavi: boolean;
};

export type YakaFiltre = "tumu" | "beyaz" | "mavi";

type Satir = {
  id: string;
  full_name?: string | null;
  name?: string | null;
  department?: string | null;
  active?: boolean | null;
  beyaz_yaka?: boolean | null;
  mavi_yaka?: boolean | null;
};

export function kisiyeCevir(s: Satir): Kisi {
  return {
    id: s.id,
    ad: (s.full_name || s.name || "İsimsiz personel").trim(),
    birim: s.department || "",
    aktif: s.active !== false,
    beyaz: !!s.beyaz_yaka,
    mavi: !!s.mavi_yaka,
  };
}

export async function kisileriGetir(sadeceAktif = true): Promise<{ veri: Kisi[]; hata?: string }> {
  let q = supabase
    .from("production_workers")
    .select("id, full_name, name, department, active, beyaz_yaka, mavi_yaka")
    .order("full_name", { ascending: true });
  if (sadeceAktif) q = q.eq("active", true);
  const { data, error } = await q;
  if (error) return { veri: [], hata: error.message };
  return { veri: ((data || []) as Satir[]).map(kisiyeCevir) };
}

export function yakayaUyar(k: Kisi, f: YakaFiltre): boolean {
  return f === "tumu" || (f === "beyaz" ? k.beyaz : k.mavi);
}

const tr = (s: string) => s.trim().toLocaleLowerCase("tr-TR");

/** "Ali Veli-Ayşe Kaya" biçimindeki kayıtlı değeri parçalara ayırır. */
export function kisiDegeriniAyir(deger: string | null | undefined): string[] {
  return String(deger || "")
    .split(/\s*[-;,]\s*/)
    .map((x) => x.trim())
    .filter(Boolean);
}

export function kisiDegeriniBirlestir(adlar: string[]): string {
  return adlar.join("-");
}

/** Listede bu adın karşılığını (büyük/küçük harf farkını yok sayarak) bulur. */
export function kisiBul(liste: Kisi[], ad: string): Kisi | undefined {
  const t = tr(ad);
  return liste.find((k) => tr(k.ad) === t);
}
