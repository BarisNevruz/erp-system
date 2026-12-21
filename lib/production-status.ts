// Üretim durumu ve gecikme tanımı: tüm sayfalar (Dashboard, Üretim Takip, Üretim Dashboard...)
// aynı kuralı buradan kullanır; böylece "Geciken" sayısı her yerde aynı çıkar.

function norm(v?: string | null) {
  return String(v ?? "").trim().toLocaleLowerCase("tr-TR");
}

/** Tamamlandı, Sevk Edildi, İptal veya %100 ise üretim bitmiş sayılır. */
export function isProductionDone(
  durum?: string | null,
  yuzde?: number | string | null
): boolean {
  const d = norm(durum);
  return (
    d === "sevk edildi" ||
    d === "sevk" ||
    d === "tamamlandı" ||
    d === "tamamlandi" ||
    d === "iptal" ||
    Number(yuzde || 0) >= 100
  );
}

function parseDay(date?: string | null): Date | null {
  if (!date) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(date));
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(String(date));
  if (isNaN(d.getTime())) return null;
  d.setHours(0, 0, 0, 0);
  return d;
}

/** Termin bugünden önceyse ve iş bitmediyse gecikmiş sayılır. */
export function isLateDay(date?: string | null, done?: boolean): boolean {
  if (done) return false;
  const target = parseDay(date);
  if (!target) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return target < today;
}

export function isProductionLate(
  termin?: string | null,
  durum?: string | null,
  yuzde?: number | string | null
): boolean {
  return isLateDay(termin, isProductionDone(durum, yuzde));
}
