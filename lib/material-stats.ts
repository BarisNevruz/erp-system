// Malzeme çeşidine göre ağırlık: Dashboard ve Proje Sipariş Kayıtları aynı
// hesaplamayı ve aynı renkleri buradan kullanır; iki grafik her zaman aynı rakamı gösterir.
// Kaynak tablo: project_orders (siyah_sac_kg, hardox_kg, ...).

export const MATERIALS = [
  { key: "siyah_sac_kg", name: "Siyah Sac", color: "#60a5fa" },
  { key: "hardox_kg", name: "Hardox", color: "#fb923c" },
  { key: "mc700_strenx_kg", name: "MC700 / Strenx", color: "#a78bfa" },
  { key: "aluminyum_kg", name: "Alüminyum", color: "#2dd4bf" },
  { key: "crni_kg", name: "CrNi", color: "#f472b6" },
  { key: "talasli_imalat_kg", name: "Talaşlı İmalat", color: "#fbbf24" },
] as const;

export type MaterialKey = (typeof MATERIALS)[number]["key"];
export type MaterialRow = Partial<Record<MaterialKey, number | string | null>>;

export type MaterialTotal = {
  key: MaterialKey;
  name: string;
  color: string;
  kg: number;
};

export function materialTotals(rows: MaterialRow[]): MaterialTotal[] {
  return MATERIALS.map((m) => ({
    key: m.key,
    name: m.name,
    color: m.color,
    kg: rows.reduce((t, r) => t + Number(r[m.key] || 0), 0),
  }));
}

export function materialGrandTotal(totals: MaterialTotal[]): number {
  return totals.reduce((t, x) => t + x.kg, 0);
}
