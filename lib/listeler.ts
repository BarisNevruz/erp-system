// Giriş formlarında seçim olarak sunulan ortak listeler.
export const BIRIMLER = [
  "Üretim",
  "Planlama",
  "Kalite",
  "Proje",
  "Yönetim",
  "Depo",
  "Sevkiyat",
  "Satınalma",
  "Satış",
  "İnsan Kaynakları",
  "İdari İşler",
  "Finans",
  "Muhasebe",
  "Danışma",
];

export const TOPLANTI_TURLERI = [
  "Genel Toplantı",
  "Üretim Toplantısı",
  "Yönetim Toplantısı",
  "Planlama Toplantısı",
  "Kalite Toplantısı",
];

export const TOPLANTI_YERLERI = [
  "Küçük Toplantı Salonu",
  "Büyük Toplantı Salonu",
  "Toplantı Odası",
];

/** Kayıtlı değer listede yoksa (eski kayıt) seçim kutusunda kaybolmasın diye listeye eklenir. */
export function seceneklerle(liste: readonly string[], deger?: string | null): string[] {
  const d = (deger || "").trim();
  return d && !liste.includes(d) ? [...liste, d] : [...liste];
}
