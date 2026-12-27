// Çalışma takvimi: hafta sonu ve resmi tatiller tek yerden okunur (Ayarlar > Resmi Tatiller).
import { supabase } from "@/lib/supabase";

export type Tatil = { id: string; tarih: string; aciklama: string; yarim_gun: boolean };
export type GunTuru = "is" | "cumartesi" | "pazar" | "arife" | "resmi";

export const GUN_ADI: Record<GunTuru, string> = {
  is: "İş günü",
  cumartesi: "Cumartesi",
  pazar: "Pazar",
  arife: "Yarım gün tatil",
  resmi: "Resmi tatil",
};

export const GUN_RENGI: Record<GunTuru, string> = {
  is: "bg-white text-slate-700 border-slate-200",
  cumartesi: "bg-amber-50 text-amber-800 border-amber-300",
  pazar: "bg-orange-100 text-orange-800 border-orange-300",
  arife: "bg-rose-50 text-rose-700 border-rose-300",
  resmi: "bg-red-600 text-white border-red-600",
};

const iki = (n: number) => String(n).padStart(2, "0");

/** Yerel tarihi YYYY-AA-GG yapar (UTC kayması olmadan). */
export function tarihMetni(d: Date): string {
  return `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
}
export function tarihOku(s: string): Date {
  const [y, a, g] = s.slice(0, 10).split("-").map(Number);
  return new Date(y, a - 1, g);
}

export function tatilHaritasi(liste: Tatil[]): Map<string, Tatil> {
  return new Map(liste.map((t) => [t.tarih.slice(0, 10), t]));
}

/** Resmi tatil hafta sonuna denk gelse de resmi tatil sayılır. */
export function gunTuru(tarih: string, tatiller: Map<string, Tatil>): GunTuru {
  const t = tatiller.get(tarih.slice(0, 10));
  if (t && !t.yarim_gun) return "resmi";
  const g = tarihOku(tarih).getDay();
  if (g === 0) return "pazar";
  if (g === 6) return "cumartesi";
  return t ? "arife" : "is";
}

export function gunAciklamasi(tarih: string, tatiller: Map<string, Tatil>): string {
  const t = tatiller.get(tarih.slice(0, 10));
  const tur = gunTuru(tarih, tatiller);
  return t ? `${GUN_ADI[tur]} · ${t.aciklama}` : GUN_ADI[tur];
}

export async function tatilleriGetir(): Promise<{ veri: Tatil[]; hata?: string }> {
  const { data, error } = await supabase.from("resmi_tatiller").select("*").order("tarih", { ascending: true });
  return error ? { veri: [], hata: error.message } : { veri: (data || []) as Tatil[] };
}

/** 2429 sayılı Kanun ve Diyanet dini günler takvimine göre. Yarım günler saat 13.00'te başlar. */
export const HAZIR_TATILLER: Record<number, [string, string, boolean?][]> = {
  2026: [
    ["2026-01-01", "Yılbaşı"],
    ["2026-03-19", "Ramazan Bayramı arifesi", true],
    ["2026-03-20", "Ramazan Bayramı 1. gün"],
    ["2026-03-21", "Ramazan Bayramı 2. gün"],
    ["2026-03-22", "Ramazan Bayramı 3. gün"],
    ["2026-04-23", "Ulusal Egemenlik ve Çocuk Bayramı"],
    ["2026-05-01", "Emek ve Dayanışma Günü"],
    ["2026-05-19", "Atatürk'ü Anma, Gençlik ve Spor Bayramı"],
    ["2026-05-26", "Kurban Bayramı arifesi", true],
    ["2026-05-27", "Kurban Bayramı 1. gün"],
    ["2026-05-28", "Kurban Bayramı 2. gün"],
    ["2026-05-29", "Kurban Bayramı 3. gün"],
    ["2026-05-30", "Kurban Bayramı 4. gün"],
    ["2026-07-15", "Demokrasi ve Milli Birlik Günü"],
    ["2026-08-30", "Zafer Bayramı"],
    ["2026-10-28", "Cumhuriyet Bayramı arifesi", true],
    ["2026-10-29", "Cumhuriyet Bayramı"],
  ],
  2027: [
    ["2027-01-01", "Yılbaşı"],
    ["2027-03-08", "Ramazan Bayramı arifesi", true],
    ["2027-03-09", "Ramazan Bayramı 1. gün"],
    ["2027-03-10", "Ramazan Bayramı 2. gün"],
    ["2027-03-11", "Ramazan Bayramı 3. gün"],
    ["2027-04-23", "Ulusal Egemenlik ve Çocuk Bayramı"],
    ["2027-05-01", "Emek ve Dayanışma Günü"],
    ["2027-05-15", "Kurban Bayramı arifesi", true],
    ["2027-05-16", "Kurban Bayramı 1. gün"],
    ["2027-05-17", "Kurban Bayramı 2. gün"],
    ["2027-05-18", "Kurban Bayramı 3. gün"],
    ["2027-05-19", "Kurban Bayramı 4. gün / 19 Mayıs"],
    ["2027-07-15", "Demokrasi ve Milli Birlik Günü"],
    ["2027-08-30", "Zafer Bayramı"],
    ["2027-10-28", "Cumhuriyet Bayramı arifesi", true],
    ["2027-10-29", "Cumhuriyet Bayramı"],
  ],
};
