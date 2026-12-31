// Fazla mesai: kişi başı günde 9 saati aşan süre; cumartesi, pazar ve resmi tatilde sürenin tamamı.
// Kesin hesap veritabanındadır (production_assignments.fazla_mesai). Kişinin o günkü bütün girişleri birlikte sayılır. Ekranlar ve raporlar yalnız oradan okur.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { hepsiniGetir, kisiSayisi, saatOku, saatYaz, type Calisma } from "@/lib/calisma";
import { GUN_ADI, gunTuru, type GunTuru, type Tatil } from "@/lib/takvim";

/** O gün kişi başı kaç saatten sonrası mesai. */
export const MESAI_SINIRI: Record<GunTuru, number> = { is: 9, arife: 4.5, cumartesi: 0, pazar: 0, resmi: 0 };
export const MESAI_TURU: Record<GunTuru, string> = { ...GUN_ADI, is: "İş günü 9 saat üstü" };
export const MESAI_TURLERI = ["is", "cumartesi", "pazar", "arife", "resmi"] as const;

/** Kaydetmeden önce gösterilen tahmin: yalnız bu satırın saatine bakar. */
export function mesaiOnizle(c: Calisma, tarih: string, tatiller: Map<string, Tatil>) {
  const tur = gunTuru(tarih, tatiller);
  return { tur, saat: Math.max(0, saatOku(c.saat) - MESAI_SINIRI[tur]) * kisiSayisi(c) };
}
export const mesaiEki = (n: number) => (n ? `, bunun ${saatYaz(n)} saati fazla mesai` : "");

type Alan = "faaliyet_id" | "alan_kaydi_id";
/** Faaliyet veya planlama kaydı başına fazla mesai. */
export async function mesaileriGetir(alan: Alan): Promise<{ veri: Map<string, number>; hata?: string }> {
  const { data, error } = await hepsiniGetir((a, b) => supabase.from("production_assignments").select("id, faaliyet_id, alan_kaydi_id, fazla_mesai").gt("fazla_mesai", 0).order("id", { ascending: true }).range(a, b));
  const m = new Map<string, number>();
  data.forEach((x) => { if (x[alan]) m.set(x[alan], (m.get(x[alan]) || 0) + Number(x.fazla_mesai)); });
  return { veri: m, hata: error?.message };
}
/** Kaydedilen günün, verilen kayıtlara düşen fazla mesaisi. */
export async function kayitMesaisi(alan: Alan, idler: string[]): Promise<number> {
  if (!idler.length) return 0;
  const { data } = await supabase.from("production_assignments").select("fazla_mesai").in(alan, idler);
  return (data || []).reduce((t: number, x: any) => t + Number(x.fazla_mesai || 0), 0);
}

export type AracSaati = { saat: number; mesai: number };
/** Araç başına toplam adam-saat ve fazla mesai. `yenile` değişince yeniden okunur. */
export function useAracSaatleri(yenile: unknown) {
  const [v, setV] = useState<{ harita: Map<string, AracSaati>; hazir: boolean; hata: string }>({ harita: new Map(), hazir: false, hata: "" });
  useEffect(() => {
    let iptal = false;
    void hepsiniGetir((a, b) => supabase.from("production_assignments").select("id, production_id, actual_hours, fazla_mesai").gt("actual_hours", 0).order("id", { ascending: true }).range(a, b)).then(({ data, error }) => {
      if (iptal) return;
      const m = new Map<string, AracSaati>();
      data.forEach((x) => { const r = m.get(x.production_id) || { saat: 0, mesai: 0 }; r.saat += Number(x.actual_hours); r.mesai += Number(x.fazla_mesai || 0); m.set(x.production_id, r); });
      setV({ harita: m, hazir: !error, hata: error?.message || "" });
    });
    return () => { iptal = true; };
  }, [yenile]);
  /** Excel ve PDF satırına eklenen iki sütun. */
  const sutunlar = (id: string) => { const r = v.harita.get(id); return v.hazir ? { "Adam-saat": r?.saat || 0, "Fazla mesai (saat)": r?.mesai || 0 } : { "Adam-saat": "Okunamadı", "Fazla mesai (saat)": "Okunamadı" }; };
  return { ...v, sutunlar };
}
