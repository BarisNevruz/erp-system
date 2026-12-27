// Adres bazlı yetki kuralları. Burada olmayan adresleri her giriş yapmış kullanıcı açabilir (yalnız görüntüleme).
// Değer: bu yetkilerden en az biri gerekir.
export const SAYFA_YETKILERI: Record<string, readonly string[]> = {
  "/veri-girisi": ["veri_yaz", "uretim_yaz", "karar_yaz", "excel_yukle"],
  "/meeting": ["karar_yaz"],
  "/proje-siparis": ["veri_yaz"],
  "/daily": ["uretim_yaz"],
  "/production-progress": ["uretim_yaz"],
  "/production-stages": ["uretim_yaz"],
  "/excel-aktar": ["excel_yukle"],
  "/settings": ["kullanici_yonet", "kisi_gor"],
  "/mail-settings": ["kisi_gor"],
  "/production-workers": ["kisi_gor"],
};

export function sayfaIzinliMi(yol: string, yetkiler: Iterable<string>): boolean {
  const anahtar = Object.keys(SAYFA_YETKILERI).find((k) => yol === k || yol.startsWith(k + "/"));
  if (!anahtar) return true;
  const s = new Set(yetkiler);
  return SAYFA_YETKILERI[anahtar].some((k) => s.has(k));
}
