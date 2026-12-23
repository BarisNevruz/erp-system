// Sunucu tarafı: bir e-postanın güncel rolü ve etkin yetkileri (kısa süreli önbellek).
import { adminClient } from "@/lib/supabase-admin";
import { rolDuzelt, type Rol } from "@/lib/roller";
import { etkinYetkiler } from "@/lib/yetki";

export type Kimlik = { rol: Rol; yetkiler: Set<string> };

const onbellek = new Map<string, { k: Kimlik | null; bitis: number }>();
const ONBELLEK_MS = 15_000;

/** Pasif veya tanımsız kullanıcı için null döner. */
export async function kimlikGetir(emailHam: string): Promise<Kimlik | null> {
  const email = String(emailHam || "").trim().toLowerCase();
  if (!email) return null;
  const simdi = Date.now();
  const o = onbellek.get(email);
  if (o && o.bitis > simdi) return o.k;
  const db = adminClient();
  if (!db) return null;
  const { data } = await db.from("profiles").select("role, active, yetkiler").eq("email", email).maybeSingle();
  let k: Kimlik | null = null;
  if (data && data.active) {
    const rol = rolDuzelt(data.role);
    k = { rol, yetkiler: new Set(etkinYetkiler(rol, (data as any).yetkiler)) };
  }
  onbellek.set(email, { k, bitis: simdi + ONBELLEK_MS });
  return k;
}

export function onbellekTemizle() {
  onbellek.clear();
}
