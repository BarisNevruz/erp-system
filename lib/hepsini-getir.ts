/** Supabase bir seferde en çok 1000 satır verir; hepsi sayfa sayfa okunur. */
export async function hepsiniGetir(sorgu: (bas: number, son: number) => PromiseLike<{ data: any; error: { message: string } | null }>): Promise<{ data: any[]; error: { message: string } | null }> {
  const hepsi: any[] = [];
  // Sunucu (/api/db) bir istekte en çok 5000 satır toplar; veritabanının yanında olduğu için 1000'erlik parçalar orada beklemeden birleşir.
  for (let bas = 0; bas < 200000;) {
    const { data, error } = await sorgu(bas, bas + 4999);
    if (error) return { data: hepsi, error };
    const n = (data || []).length;
    hepsi.push(...(data || []));
    bas += n;
    if (!n || n % 1000) break;
  }
  return { data: hepsi, error: null };
}
