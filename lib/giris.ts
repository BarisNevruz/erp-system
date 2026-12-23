// Sunucu tarafı giriş yardımcıları: profil/rol okuma ve e-posta + şifre doğrulama.
import { adminClient } from "@/lib/supabase-admin";
import { sifreDogrula } from "@/lib/sifre";
import { rolDuzelt, type Rol } from "@/lib/roller";
import { etkinYetkiler } from "@/lib/yetki";

export type Profil = { full_name: string | null; role: Rol; active: boolean; yetkiler: string[] };

export async function profilGetir(email: string): Promise<Profil | null> {
  const db = adminClient();
  if (!db) return null;
  const { data } = await db
    .from("profiles")
    .select("full_name, role, active, yetkiler")
    .eq("email", email.trim().toLowerCase())
    .maybeSingle();
  if (!data) return null;
  const rol = rolDuzelt(data.role);
  return { full_name: data.full_name, role: rol, active: !!data.active, yetkiler: etkinYetkiler(rol, (data as any).yetkiler) };
}

const DENEME_LIMITI = 5;
const KILIT_DAKIKA = 15;

export async function sifreyleGiris(email: string, sifre: string) {
  const db = adminClient();
  if (!db) throw new Error("SUNUCU_ANAHTARI_YOK");
  const e = email.trim().toLowerCase();
  if (!e || !sifre) return null;

  const { data: k } = await db.from("kullanici_sifreleri").select("*").eq("email", e).maybeSingle();
  const profil = await profilGetir(e);

  // Kullanıcı yoksa da aynı sürede cevap ver (kullanıcı varlığı sızmasın).
  if (!k || !profil || !profil.active) {
    await sifreDogrula(sifre, "scrypt$16384$00$00");
    return null;
  }
  if (k.kilit_bitis && new Date(k.kilit_bitis) > new Date()) throw new Error("KILITLI");

  const ok = await sifreDogrula(sifre, k.sifre_hash);
  if (!ok) {
    const deneme = (k.hatali_deneme ?? 0) + 1;
    const kilitle = deneme >= DENEME_LIMITI;
    await db
      .from("kullanici_sifreleri")
      .update({
        hatali_deneme: kilitle ? 0 : deneme,
        kilit_bitis: kilitle ? new Date(Date.now() + KILIT_DAKIKA * 60000).toISOString() : null,
      })
      .eq("email", e);
    return null;
  }
  if (k.hatali_deneme || k.kilit_bitis) {
    await db.from("kullanici_sifreleri").update({ hatali_deneme: 0, kilit_bitis: null }).eq("email", e);
  }
  return { id: e, email: e, name: profil.full_name || e, role: profil.role };
}
