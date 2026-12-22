// Adres bazlı rol kuralları. Burada olmayan adresleri her giriş yapmış rol açabilir.
import type { Rol } from "@/lib/roller";

const VERI_GIRISI: readonly Rol[] = ["Yönetici", "Mühendis", "Operatör"];

export const SAYFA_ROLLERI: Record<string, readonly Rol[]> = {
  "/veri-girisi": VERI_GIRISI,
  "/meeting": ["Yönetici", "Mühendis"],
  "/proje-siparis": ["Yönetici", "Mühendis"],
  "/daily": VERI_GIRISI,
  "/production-progress": VERI_GIRISI,
  "/production-stages": VERI_GIRISI,
  "/excel-aktar": ["Yönetici", "Mühendis"],
  "/settings": ["Yönetici", "Mühendis"],
};

export function sayfaIzinliMi(yol: string, rol: Rol): boolean {
  const anahtar = Object.keys(SAYFA_ROLLERI).find((k) => yol === k || yol.startsWith(k + "/"));
  return !anahtar || SAYFA_ROLLERI[anahtar].includes(rol);
}
