// Proje siparişi ile müşteri siparişi arasındaki bağ ve süre hesabı.
import { supabase } from "@/lib/supabase";
import { tarihOku } from "@/lib/takvim";

export type ProjeOzet = {
  id: string;
  customer_order_id?: string | null;
  proje_sorumlusu?: string | null;
  proje_baslama_tarihi?: string | null;
  proje_bitis_tarihi?: string | null;
  proje_siparis_tarihi?: string | null;
  tedarikci?: string | null;
  satin_alma_yapildi?: boolean | null;
  satin_alma_tarihi?: string | null;
};

/** Takvim günü, ilk ve son gün dahil. Bitmemiş projede bugüne kadar geçen süre. */
export function projeGun(bas?: string | null, bit?: string | null): number | null {
  if (!bas) return null;
  const s = tarihOku(bas).getTime();
  const e = bit ? tarihOku(bit).getTime() : new Date().setHours(0, 0, 0, 0);
  const g = Math.round((e - s) / 86400000) + 1;
  return g > 0 ? g : null;
}

export function projeGunMetni(k: ProjeOzet): string {
  const g = projeGun(k.proje_baslama_tarihi, k.proje_bitis_tarihi);
  if (g === null) return "-";
  return k.proje_bitis_tarihi ? `${g} gün` : `${g} gün (sürüyor)`;
}

/** Siparişin proje kayıtları. Hata varsa akış durdurulur, sessizce geçilmez. */
export async function siparisinProjeleri(orderId: string): Promise<{ veri: ProjeOzet[]; hata?: string }> {
  const { data, error } = await supabase.from("project_orders").select("*").eq("customer_order_id", orderId);
  return error ? { veri: [], hata: error.message } : { veri: (data || []) as ProjeOzet[] };
}
