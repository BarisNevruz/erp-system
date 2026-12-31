// İş bölümleri (kaynakçı, boyacı…): Ayarlar > İş Bölümleri'nden yönetilir, çalışma saati girilen her yerde seçilir.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type IsKolu = { id: string; name: string; active: boolean };
export async function isKollariGetir(): Promise<{ veri: IsKolu[]; hata?: string }> {
  const { data, error } = await supabase.from("is_kollari").select("id, name, active");
  if (error) return { veri: [], hata: error.message };
  return { veri: ((data || []) as IsKolu[]).sort((a, b) => a.name.localeCompare(b.name, "tr")) };
}
// Aynı anda açılan birçok satır listeyi bir kez okur; birkaç saniye sonra açılan sayfa yenisini alır.
let ortak: { zaman: number; is: ReturnType<typeof isKollariGetir> } | null = null;
export function useIsKollari() {
  const [durum, setDurum] = useState<{ adlar: string[]; hata: string }>({ adlar: [], hata: "" });
  useEffect(() => {
    let iptal = false;
    if (!ortak || Date.now() - ortak.zaman > 3000) ortak = { zaman: Date.now(), is: isKollariGetir() };
    void ortak.is.then((r) => { if (!iptal) setDurum({ adlar: r.veri.filter((x) => x.active !== false).map((x) => x.name), hata: r.hata || "" }); });
    return () => { iptal = true; };
  }, []);
  return durum;
}
