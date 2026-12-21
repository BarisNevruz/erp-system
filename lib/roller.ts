// Roller ve yetki yardımcıları (istemci ve sunucuda ortak kullanılır).

export const ROLLER = ["Yönetici", "Mühendis", "Operatör", "Kalite", "Görüntüleyici"] as const;
export type Rol = (typeof ROLLER)[number];

/** Veritabanında farklı yazılmış rolleri (Yonetici, Goruntuleyici, ...) tek biçime çevirir. */
export function rolDuzelt(r: unknown): Rol {
  const n = String(r ?? "")
    .trim()
    .toLocaleLowerCase("tr-TR")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ç/g, "c")
    .replace(/ğ/g, "g");
  if (n === "yonetici") return "Yönetici";
  if (n === "muhendis") return "Mühendis";
  if (n === "operator") return "Operatör";
  if (n === "kalite") return "Kalite";
  return "Görüntüleyici";
}

/** Yönetici ve Mühendis her giriş sayfasını kullanabilir. */
export const duzenleyebilirMi = (r: Rol) => r === "Yönetici" || r === "Mühendis";
