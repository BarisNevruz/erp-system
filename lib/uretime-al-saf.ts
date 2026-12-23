// Saf (istemciden bağımsız) durum yardımcısı: Excel planlayıcısı ve testler bunu kullanır.
export function uretimeAlindiMi(durum?: string | null): boolean {
  const d = String(durum ?? "").trim().toLocaleLowerCase("tr-TR");
  return !(d === "" || d === "beklemede" || d === "planlandı" || d === "planlandi" || d === "iptal");
}
