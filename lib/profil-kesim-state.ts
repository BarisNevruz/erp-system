// Profil kesim optimizasyonu (public/profil-kesim.html) için hesap kaydı yardımcıları.
// Program dosyasına dokunulmaz: girdiler programın kendi kayıt anahtarından (localStorage),
// sonuçlar iframe belgesindeki sonuç tablolarından okunur (aynı kaynak / same-origin).

export const STORAGE_KEY = "LazerKesimOptimizasyon_v4";

export type ProfilGirdi = {
  kerf?: string;
  stoklar: Record<string, unknown>[];
  parcalar: Record<string, unknown>[];
  geom?: Record<string, unknown>;
};

export type ProfilSonuc = {
  durum: string;
  plan: string[][];
  kalan: string[][];
};

type Win = Window & {
  verileriKaydet?: () => void;
  verileriYukle?: () => boolean;
  enFiresizKesimHesapla?: () => void;
  eval: (s: string) => unknown;
};

const clean = (s: string | null | undefined) => (s || "").replace(/\s+/g, " ").trim();

function rowsOf(doc: Document, bodyId: string): string[][] {
  const out: string[][] = [];
  doc.querySelectorAll(`#${bodyId} tr`).forEach((tr) => {
    const cells = Array.from(tr.querySelectorAll("td")).map((td) =>
      clean((td as HTMLElement).innerText)
    );
    if (cells.length) out.push(cells);
  });
  return out;
}

export function sonucVarMi(doc: Document): boolean {
  const el = doc.getElementById("sonucAlani") as HTMLElement | null;
  return !!el && el.style.display !== "none" && !!doc.querySelector("#sonucBody tr");
}

export function captureGirdi(win: Window): ProfilGirdi | null {
  const w = win as Win;
  try {
    w.verileriKaydet?.();
    const raw = win.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const veri = JSON.parse(raw) as ProfilGirdi;
    if (!Array.isArray(veri.stoklar) || !Array.isArray(veri.parcalar)) return null;
    // DXF geometrileri bellekte tutulur; kullanılan parçaların geometrisini de sakla.
    try {
      const store = w.eval("DXF_GEOM_STORE") as Record<string, unknown> | undefined;
      if (store) {
        const ids = new Set(veri.parcalar.map((p) => String(p.geomId || "")).filter(Boolean));
        const geom: Record<string, unknown> = {};
        ids.forEach((id) => {
          if (store[id] !== undefined) geom[id] = store[id];
        });
        if (Object.keys(geom).length && JSON.stringify(geom).length < 2_000_000) veri.geom = geom;
      }
    } catch {
      /* geometri okunamazsa girdiler yine de kaydedilir */
    }
    return veri;
  } catch {
    return null;
  }
}

export function captureSonuc(doc: Document): ProfilSonuc | null {
  if (!sonucVarMi(doc)) return null;
  return {
    durum: clean(doc.getElementById("eksikDurumBanner")?.textContent),
    plan: rowsOf(doc, "sonucBody"),
    kalan: rowsOf(doc, "kalanBody"),
  };
}

/** Kısa özet: durum bandı + özet satırı (verim, fire, kg). */
export function ozetYaz(s: ProfilSonuc | null, g: ProfilGirdi | null): string {
  if (!s) return g ? `${g.stoklar.length} stok satırı, ${g.parcalar.length} parça satırı (hesaplanmadı)` : "";
  const ozet = s.plan.find((r) => r[0] === "ÖZET");
  const parts = [s.durum.replace(/^[✓⚠]\s*/, "")];
  if (ozet) parts.unshift(`${ozet[2]} · ${ozet[4]} · Kg ${ozet[6]}`);
  return parts.join(" — ").slice(0, 400);
}

export function restoreGirdi(win: Window, g: ProfilGirdi, hesapla: boolean): boolean {
  const w = win as Win;
  try {
    const { geom, ...veri } = g;
    if (geom) {
      const store = w.eval("DXF_GEOM_STORE") as Record<string, unknown>;
      Object.assign(store, geom);
    }
    win.localStorage.setItem(STORAGE_KEY, JSON.stringify(veri));
    if (!w.verileriYukle || !w.verileriYukle()) return false;
    if (hesapla) w.enFiresizKesimHesapla?.();
    w.verileriKaydet?.();
    return true;
  } catch {
    return false;
  }
}

const num = (v: unknown) => {
  const n = parseFloat(String(v ?? "").replace(",", "."));
  return Number.isNaN(n) ? String(v ?? "") : n;
};

export function excelSayfalari(g: ProfilGirdi, s: ProfilSonuc | null) {
  const sheets: { name: string; rows: Record<string, string | number>[] }[] = [];
  if (s) {
    sheets.push({
      name: "Kesim Planı",
      rows: s.plan.map((r) => ({
        Profil: r[0] ?? "",
        Stok: r[1] ?? "",
        Parçalar: r[2] ?? "",
        Fire: r[3] ?? "",
        "Kesim Şeması": r[4] ?? "",
        Adet: r[5] ?? "",
        "Kg (Kes/Fire)": r[6] ?? "",
      })),
    });
    sheets.push({
      name: "Stokta Kalanlar",
      rows: s.kalan.map((r) => ({
        Profil: r[0] ?? "",
        Stok: r[1] ?? "",
        Durum: r[2] ?? "",
        Adet: r[3] ?? "",
        Kg: r[4] ?? "",
      })),
    });
  }
  sheets.push({
    name: "Stok Listesi",
    rows: g.stoklar.map((x) => ({
      Profil: String(x.tip ?? ""),
      Boy: num(x.boy),
      Adet: num(x.adet),
      "Kg/m": num(x.kgm),
      Önce: x.oncelik ? "Evet" : "",
    })),
  });
  sheets.push({
    name: "Kesilecek Parçalar",
    rows: g.parcalar.map((x) => ({
      Profil: String(x.tip ?? ""),
      Boy: num(x.boy),
      Adet: num(x.adet),
      "Kg/m": num(x.kgm),
      Kod: String(x.kod ?? ""),
      "Sol°": num(x.sol),
      "Sağ°": num(x.sag),
      Yüzey: num(x.yuzey),
    })),
  });
  return sheets;
}
