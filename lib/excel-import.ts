import { musteriBirlestir, urunBirlestir } from "./ad-birlestir";
/**
 * Excel içe aktarma mantığı (saf fonksiyonlar, tarayıcıya veya Supabase'e bağlı değil).
 * - Başlık satırını kendisi bulur
 * - Sütun adlarını (Türkçe karakter ve yazım farkı fark etmeksizin) alanlarla eşleştirir
 * - Tarih ve sayıları farklı biçimlerden okur
 */

import { uretimeAlindiMi } from "./uretime-al-saf";

export type FieldType = "text" | "number" | "date";

export type FieldDef = {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  /** Excel başlığında geçebilecek diğer adlar */
  synonyms: string[];
  /** Excel'de bu sütun yoksa kullanılacak değer */
  defaultValue?: string | number | null;
  /** Yalnızca tam / içeren eşleşme; ortak kelimeyle tahmin yapılmaz */
  strict?: boolean;
};

export type TargetDef = {
  key: string;
  label: string;
  table: string;
  fields: FieldDef[];
  /** Tekrar kontrolünde kullanılan alanlar */
  dedupeKeys: string[];
  /** Özel akış (ör. iş emri -> sipariş + üretim kaydı) */
  special?: "imalat" | "agirlik";
  /** Aynı anahtarlı kayıt varsa üzerine yaz (yoksa tekrar eden kayıt atlanır) */
  updateExisting?: boolean;
  /** Dosya türünü ayırt eden başlıklar: biri bulunursa o hedef öne çıkar */
  hint?: string[];
};

export const TARGETS: TargetDef[] = [
  {
    key: "customer_orders",
    label: "Müşteri Siparişleri",
    table: "customer_orders",
    dedupeKeys: ["siparis_no"],
    fields: [
      { key: "siparis_no", label: "Sipariş No", type: "text", required: true, synonyms: ["sip no", "siparis numarasi", "order no", "order number", "belge no", "po no", "siparis kodu"] },
      { key: "musteri", label: "Müşteri", type: "text", required: true, synonyms: ["musteri adi", "cari", "cari adi", "cari unvan", "firma", "firma adi", "customer", "unvan", "alici"] },
      { key: "proje_adi", label: "Proje Adı", type: "text", synonyms: ["proje", "project", "is adi", "is emri"] },
      { key: "urun_tipi", label: "Ürün Tipi", type: "text", required: true, synonyms: ["urun", "urun adi", "urun cinsi", "tip", "model", "arac tipi", "product", "stok adi", "malzeme adi"] },
      { key: "adet", label: "Adet", type: "number", defaultValue: 1, synonyms: ["miktar", "urun adeti", "siparis adedi", "qty", "quantity", "adedi"] },
      { key: "siparis_tarihi", label: "Sipariş Tarihi", type: "date", synonyms: ["tarih", "siparis tar", "belge tarihi", "order date", "kayit tarihi"] },
      { key: "termin_tarihi", label: "Termin Tarihi", type: "date", synonyms: ["termin", "teslim tarihi", "teslim", "sevk tarihi", "vade", "delivery date", "due date"] },
      { key: "aciklama", label: "Açıklama", type: "text", synonyms: ["not", "notlar", "aciklamalar", "description", "note", "detay"] },
      { key: "durum", label: "Durum", type: "text", defaultValue: "Aktif", synonyms: ["statu", "status", "siparis durumu"] },
    ],
  },
  {
    key: "project_orders",
    label: "Proje Siparişleri",
    table: "project_orders",
    dedupeKeys: ["proje_adi", "urun_tipi", "proje_siparis_tarihi"],
    fields: [
      { key: "proje_siparis_tarihi", label: "Proje Sipariş Tarihi", type: "date", synonyms: ["siparis tarihi", "tarih", "proje tarihi", "kayit tarihi"] },
      { key: "termin_tarihi", label: "Termin Tarihi", type: "date", synonyms: ["termin", "teslim tarihi", "teslim", "sevk tarihi"] },
      { key: "proje_adi", label: "Proje Adı", type: "text", required: true, synonyms: ["proje", "project", "is adi", "is emri"] },
      { key: "urun_tipi", label: "Ürün Tipi", type: "text", synonyms: ["urun", "urun adi", "tip", "model", "arac tipi"] },
      { key: "urun_adeti", label: "Ürün Adeti", type: "number", synonyms: ["adet", "miktar", "adedi", "qty"] },
      { key: "siyah_sac_kg", label: "Siyah Sac (kg)", type: "number", synonyms: ["siyah sac", "sac kg", "st37", "s355", "siyah sac agirligi"] },
      { key: "hardox_kg", label: "Hardox (kg)", type: "number", synonyms: ["hardox"] },
      { key: "mc700_strenx_kg", label: "MC700 / Strenx (kg)", type: "number", synonyms: ["mc700", "strenx", "mc 700", "mc700 strenx", "s700"] },
      { key: "aluminyum_kg", label: "Alüminyum (kg)", type: "number", synonyms: ["aluminyum", "aluminium", "alu", "alu kg"] },
      { key: "crni_kg", label: "CrNi (kg)", type: "number", synonyms: ["crni", "cr ni", "paslanmaz", "inox", "paslanmaz kg"] },
      { key: "talasli_imalat_kg", label: "Talaşlı İmalat (kg)", type: "number", synonyms: ["talasli imalat", "talasli", "torna", "cnc kg"] },
      { key: "musteri_adi", label: "Müşteri Adı", type: "text", synonyms: ["musteri", "cari", "cari adi", "firma", "customer"] },
      { key: "tamamlanma_yuzdesi", label: "Tamamlanma (%)", type: "number", defaultValue: 0, synonyms: ["tamamlanma", "ilerleme", "yuzde", "tamamlanma orani", "progress"] },
    ],
  },
  {
    key: "daily_activities",
    label: "Günlük Faaliyet",
    table: "daily_activities",
    dedupeKeys: ["activity_date", "activity_text"],
    fields: [
      { key: "activity_date", label: "Tarih", type: "date", required: true, synonyms: ["faaliyet tarihi", "gun", "date"] },
      { key: "activity_text", label: "Faaliyet", type: "text", required: true, synonyms: ["faaliyet metni", "yapilan is", "yapilan isler", "aciklama", "is", "activity", "konu", "madde"] },
    ],
  },
];

/* ---------- metin yardımcıları ---------- */

/** Türkçe karakterleri sadeleştirir, küçük harfe çevirir, harf ve rakam dışını atar */
export function normalize(input: unknown): string {
  return String(input ?? "")
    .replace(/İ/g, "i")
    .replace(/I/g, "i")
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

const squash = (s: string) => s.replace(/\s+/g, "");

function isEmpty(v: unknown) {
  return v === null || v === undefined || String(v).trim() === "";
}

/* ---------- başlık satırı ---------- */

/** İlk 30 satır içinde, en çok metin (sayı olmayan) hücresi olan satırı başlık sayar */
export function findHeaderRow(rows: unknown[][]): number {
  let best = -1;
  let bestScore = 0;
  const limit = Math.min(rows.length, 30);
  for (let i = 0; i < limit; i++) {
    const row = rows[i] || [];
    let score = 0;
    for (const c of row) {
      if (isEmpty(c)) continue;
      if (typeof c === "number") continue;
      if (/^[\d.,\s%-]+$/.test(String(c))) continue;
      score++;
    }
    if (score > bestScore) {
      bestScore = score;
      best = i;
    }
  }
  return bestScore >= 2 ? best : 0;
}

/* ---------- sütun eşleştirme ---------- */

export type ColumnMapping = Record<string, number | null>; // alan anahtarı -> sütun sırası

function scoreMatch(header: string, field: FieldDef): number {
  const h = normalize(header);
  if (!h) return 0;
  const hs = squash(h);
  // Sayı alanları tarih sütunlarına bağlanmaz (ör. "Sac Kesim Talep Tarihi" bir ağırlık değildir)
  if (field.type === "number" && /tarih|termin|date/.test(h)) return 0;
  const candidates = [field.key.replace(/_/g, " "), field.label, ...field.synonyms].map(normalize);

  let best = 0;
  for (const c of candidates) {
    if (!c) continue;
    const cs = squash(c);
    if (hs === cs) best = Math.max(best, c === normalize(field.label) || c === field.key.replace(/_/g, " ") ? 100 : 92);
    else if (cs.length >= 4 && hs.includes(cs)) best = Math.max(best, 65 + Math.min(20, cs.length));
    else if (hs.length >= 4 && cs.includes(hs)) best = Math.max(best, 55);
    else if (!field.strict) {
      // ortak kelime oranı
      const a = new Set(h.split(" "));
      const b = c.split(" ");
      const common = b.filter((w) => w.length >= 3 && a.has(w)).length;
      if (common > 0) best = Math.max(best, 40 + (common / b.length) * 20);
    }
  }
  return best;
}

/** Her alana en uygun sütunu seçer; bir sütun yalnızca bir alana gider */
export function autoMap(headers: string[], target: TargetDef): { mapping: ColumnMapping; score: number } {
  const pairs: { field: string; col: number; s: number }[] = [];
  for (const f of target.fields) {
    headers.forEach((h, col) => {
      const s = scoreMatch(h, f);
      if (s >= 50) pairs.push({ field: f.key, col, s });
    });
  }
  pairs.sort((a, b) => b.s - a.s);

  const mapping: ColumnMapping = {};
  target.fields.forEach((f) => (mapping[f.key] = null));
  const usedCols = new Set<number>();
  const usedFields = new Set<string>();
  let score = 0;
  for (const p of pairs) {
    if (usedCols.has(p.col) || usedFields.has(p.field)) continue;
    mapping[p.field] = p.col;
    usedCols.add(p.col);
    usedFields.add(p.field);
    score += p.s;
  }
  // zorunlu alan eşleşmemişse hedefi zayıflat
  for (const f of target.fields) if (f.required && mapping[f.key] === null) score -= 30;
  return { mapping, score };
}

/** Başlıklara göre en uygun hedef tabloyu sıralar */
export function detectTarget(headers: string[]) {
  const hs = headers.map((h) => squash(normalize(h)));
  return TARGETS.map((t) => {
    const m = autoMap(headers, t);
    const bonus = (t.hint || []).some((k) => hs.includes(squash(normalize(k)))) ? 120 : 0;
    return { target: t, ...m, score: m.score + bonus };
  }).sort((a, b) => b.score - a.score);
}

/** Aynı başlıklara sahip dosyalar için kayıtlı eşleştirmeyi bulmak üzere anahtar */
export function headerSignature(headers: string[]): string {
  return headers.map(normalize).filter(Boolean).sort().join("|");
}

/* ---------- değer çevirme ---------- */

const pad = (n: number) => String(n).padStart(2, "0");

export function parseDate(v: unknown): string | null {
  if (isEmpty(v)) return null;

  if (v instanceof Date && !isNaN(v.getTime())) {
    return `${v.getFullYear()}-${pad(v.getMonth() + 1)}-${pad(v.getDate())}`;
  }

  // Excel seri numarası
  if (typeof v === "number" || /^\d{5}(\.\d+)?$/.test(String(v).trim())) {
    const n = Number(v);
    if (n > 20000 && n < 80000) {
      const d = new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000);
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    }
    return null;
  }

  const s = String(v).trim();

  let m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (m) return validDate(+m[1], +m[2], +m[3]);

  m = s.match(/^(\d{1,2})[-/. ](\d{1,2})[-/. ](\d{2,4})/);
  if (m) {
    let y = +m[3];
    if (y < 100) y += 2000;
    return validDate(y, +m[2], +m[1]); // gün.ay.yıl (Türkiye)
  }

  const months: Record<string, number> = {
    ocak: 1, subat: 2, mart: 3, nisan: 4, mayis: 5, haziran: 6, temmuz: 7, agustos: 8, eylul: 9, ekim: 10, kasim: 11, aralik: 12,
  };
  m = normalize(s).match(/^(\d{1,2}) ([a-z]+) (\d{4})/);
  if (m && months[m[2]]) return validDate(+m[3], months[m[2]], +m[1]);

  return null;
}

function validDate(y: number, mo: number, d: number): string | null {
  if (y < 1990 || y > 2100 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** "1.234,56", "1,234.56", "12 kg", "%85" gibi değerleri sayıya çevirir. Çevrilemezse null. */
export function parseNumber(v: unknown): number | null {
  if (isEmpty(v)) return null;
  if (typeof v === "number") return isFinite(v) ? v : null;

  let s = String(v).trim().replace(/[^\d.,-]/g, "");
  if (!s || !/\d/.test(s)) return null;

  const dots = (s.match(/\./g) || []).length;
  const commas = (s.match(/,/g) || []).length;

  if (dots && commas) {
    // son görülen ayraç ondalıktır
    if (s.lastIndexOf(",") > s.lastIndexOf(".")) s = s.replace(/\./g, "").replace(",", ".");
    else s = s.replace(/,/g, "");
  } else if (commas) {
    s = commas > 1 ? s.replace(/,/g, "") : s.replace(",", ".");
  } else if (dots) {
    if (dots > 1) s = s.replace(/\./g, "");
    else if (/^-?[1-9]\d{0,2}\.\d{3}$/.test(s)) s = s.replace(".", ""); // 12.500 = 12500
  }

  const n = Number(s);
  return isFinite(n) ? n : null;
}

/* ---------- kayıt üretimi ---------- */

export type ImportRow = {
  /** Excel'deki satır numarası (1'den başlar) */
  excelRow: number;
  record: Record<string, string | number | null>;
  problems: string[];
  /** Hata sayılmayan bilgi notları */
  notes: string[];
};

/** Excel'in boş tarih hücresine yazdığı 1900-01-01 / 0 gibi yer tutucu değerler */
function isPlaceholderDate(v: unknown): boolean {
  if (typeof v === "number") return v >= 0 && v < 100;
  return /^1900-01-0?1/.test(String(v).trim()) || /^0?1[./-]0?1[./-]1900/.test(String(v).trim());
}

export function buildRecords(
  target: TargetDef,
  rows: unknown[][],
  headerIdx: number,
  mapping: ColumnMapping
): ImportRow[] {
  const out: ImportRow[] = [];

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const raw = rows[i] || [];
    if (raw.every(isEmpty)) continue;

    const record: Record<string, string | number | null> = {};
    const problems: string[] = [];
    const notes: string[] = [];
    let anyMapped = false;

    for (const f of target.fields) {
      const col = mapping[f.key];
      const cell = col === null || col === undefined ? undefined : raw[col];
      const empty = isEmpty(cell);
      if (!empty) anyMapped = true;

      if (!empty && f.type === "date" && isPlaceholderDate(cell)) {
        notes.push(`${f.label} boş bırakıldı (Excel'de "${String(cell)}" yazıyor)`);
        record[f.key] = null;
        if (f.required) problems.push(`${f.label} boş`);
        continue;
      }

      if (empty) {
        if (f.required) problems.push(`${f.label} boş`);
        record[f.key] = f.defaultValue !== undefined ? f.defaultValue : f.type === "number" ? null : f.type === "date" ? null : "";
        continue;
      }

      if (f.type === "number") {
        const n = parseNumber(cell);
        if (n === null) {
          problems.push(`${f.label} sayı değil: "${String(cell)}"`);
          record[f.key] = null;
        } else record[f.key] = n;
      } else if (f.type === "date") {
        const d = parseDate(cell);
        if (!d) {
          problems.push(`${f.label} tarih değil: "${String(cell)}"`);
          record[f.key] = null;
        } else record[f.key] = d;
      } else {
        const ham = String(cell).trim();
        record[f.key] =
          f.key === "musteri" || f.key === "musteri_adi"
            ? musteriBirlestir(ham)
            : f.key === "urun_tipi"
            ? urunBirlestir(ham)
            : ham;
      }
    }

    if (!anyMapped) continue;
    out.push({ excelRow: i + 1, record, problems, notes });
  }
  return out;
}

/** Tekrar kontrolü için anahtar üretir */
export function dedupeKey(target: TargetDef, record: Record<string, unknown>): string {
  return target.dedupeKeys.map((k) => normalize(record[k])).join("§");
}

/* =====================================================================
 * İMALAT TAKİP: bir satır = bir iş emri. Tek Excel'den iki yere yazılır:
 *   1) Müşteri siparişi  (customer_orders)
 *   2) Üretim kayıtları  (production_tracking), İmalat No aralığındaki her numara için bir kayıt
 * Mevcut kayıt varsa üzerine yazar. Excel'de boş olan hücre, sistemdeki dolu değeri silmez.
 * ===================================================================== */

export const IMALAT_TARGET: TargetDef = {
  key: "imalat_takip",
  label: "İmalat Takip (iş emri → sipariş + üretim)",
  table: "customer_orders",
  special: "imalat",
  dedupeKeys: ["is_emri_no", "siparis_no"],
  fields: [
    { key: "is_emri_no", label: "İş Emri No", type: "text", required: true, synonyms: ["is emri", "isemri", "is emri numarasi"] },
    { key: "musteri", label: "Müşteri Adı", type: "text", required: true, synonyms: ["musteri", "cari", "cari adi", "firma"] },
    { key: "urun_tipi", label: "Ürün Tipi", type: "text", required: true, synonyms: ["urun", "tip", "model"] },
    { key: "proje_adi", label: "Ürün Sipariş Kodu", type: "text", synonyms: ["siparis kodu", "urun kodu", "proje kodu"] },
    { key: "siparis_tarihi", label: "Kesinleşmiş Sipariş Tarihi", type: "date", synonyms: ["siparis tarihi", "kesinlesmis siparis"] },
    { key: "termin_tarihi", label: "Teslim Tarihi", type: "date", synonyms: ["termin", "termin tarihi", "sevk tarihi"] },
    { key: "takim", label: "Takım", type: "number", synonyms: ["adet", "urun adeti", "miktar", "takim adedi"] },
    { key: "imalat_no", label: "İmalat No", type: "text", synonyms: ["uretim no", "imalat numarasi", "seri no", "sasi no"] },
    { key: "baslama", label: "Proje Başlama", type: "date", synonyms: ["baslama tarihi", "uretim baslama", "fiili baslama"] },
    { key: "bitis", label: "Proje Bitiş (Montaj Dahil)", type: "date", synonyms: ["proje bitis", "bitis tarihi", "uretim bitis", "fiili bitis"] },
    { key: "durum", label: "İmalat Durumu", type: "text", synonyms: ["uretim durumu", "durum", "statu"] },
    { key: "toplam_kg", label: "Toplam KG", type: "number", synonyms: ["toplam agirlik", "agirlik kg", "kg"] },
    { key: "ms", label: "M/S", type: "text", strict: true, synonyms: ["m s", "mamul stok", "mamul/stok"] },
    { key: "ulke", label: "Ülke", type: "text", strict: true, synonyms: ["ulke adi", "country", "sevk ulkesi"] },
    { key: "sac_kesim_talep_tarihi", label: "Sac Kesim Talep Tarihi", type: "date", strict: true, synonyms: ["sac kesim talep"] },
    { key: "tedarik_termin_tarihi", label: "Planlanan Tedarik Termin", type: "date", strict: true, synonyms: ["tedarik termin", "planlanan tedarik"] },
    { key: "proje_parca_kodu", label: "Proje Parça Kodu", type: "text", strict: true, synonyms: ["parca kodu", "proje parca"] },
    { key: "plan_baslama_tarihi", label: "Planlanan Proje Başlama", type: "date", strict: true, synonyms: ["planlanan baslama", "plan baslama"] },
    { key: "plan_bitis_tarihi", label: "Planlanan Proje Bitiş", type: "date", strict: true, synonyms: ["planlanan bitis", "plan bitis"] },
    // Malzeme çeşidine göre ağırlık (isteğe bağlı; Excel'de bu sütunlar varsa yazılır, yoksa atlanır)
    { key: "siyah_sac_kg", label: "Siyah Sac (kg)", type: "number", strict: true, synonyms: ["siyah sac", "siyah sac kg", "sac kg", "st37", "s355"] },
    { key: "hardox_kg", label: "Hardox (kg)", type: "number", strict: true, synonyms: ["hardox", "hardox kg"] },
    { key: "mc700_strenx_kg", label: "MC700 / Strenx (kg)", type: "number", strict: true, synonyms: ["mc700", "strenx", "mc 700", "mc700 strenx", "mc700 strenx kg", "s700"] },
    { key: "aluminyum_kg", label: "Alüminyum (kg)", type: "number", strict: true, synonyms: ["aluminyum", "aluminium", "alu", "aluminyum kg"] },
    { key: "crni_kg", label: "CrNi (kg)", type: "number", strict: true, synonyms: ["crni", "cr ni", "paslanmaz", "inox", "crni kg"] },
    { key: "talasli_imalat_kg", label: "Talaşlı İmalat (kg)", type: "number", strict: true, synonyms: ["talasli imalat", "talasli", "torna", "talasli imalat kg"] },
    { key: "diger_kg", label: "Diğer Malzeme (kg)", type: "number", strict: true, synonyms: ["diger", "diger kg", "diger malzeme"] },
  ],
};
IMALAT_TARGET.hint = ["Kesinleşmiş Sipariş Tarihi", "Ürün Sipariş Kodu"];
TARGETS.push(IMALAT_TARGET);

/* =====================================================================
 * AĞIRLIK DETAYI: iş emrine göre doğrulanmış (sipariş mailinden) malzeme ağırlıkları.
 * Yalnız mevcut iş emirlerini günceller, yeni sipariş açmaz.
 * ===================================================================== */
export const AGIRLIK_TARGET: TargetDef = {
  key: "agirlik_detay",
  label: "Ağırlık Detayı (iş emrine göre malzeme kg, günceller)",
  table: "customer_orders",
  special: "agirlik",
  dedupeKeys: ["is_emri_no"],
  hint: ["ERP Toplam KG", "Fark kg (ERP - mail)"],
  fields: [
    { key: "is_emri_no", label: "İş Emri No", type: "text", required: true, synonyms: ["is emri", "isemri"] },
    { key: "proje_adi", label: "Ürün Kodu", type: "text", strict: true, synonyms: ["urun siparis kodu", "proje kodu"] },
    { key: "siyah_sac_kg", label: "Siyah sac kg", type: "number", strict: true, synonyms: ["siyah sac", "sac kg", "st37", "s355"] },
    { key: "mc700_strenx_kg", label: "MC700 kg", type: "number", strict: true, synonyms: ["mc700", "strenx", "mc 700 strenx"] },
    { key: "hardox_kg", label: "Hardox/NM450 kg", type: "number", strict: true, synonyms: ["hardox", "nm450", "hardox kg"] },
    { key: "crni_kg", label: "Paslanmaz kg", type: "number", strict: true, synonyms: ["paslanmaz", "crni", "inox"] },
    { key: "aluminyum_kg", label: "Alüminyum kg", type: "number", strict: true, synonyms: ["aluminyum", "alu"] },
    { key: "diger_kg", label: "Diğer kg", type: "number", strict: true, synonyms: ["diger", "diger malzeme"] },
    { key: "toplam_kg", label: "Toplam kg", type: "number", strict: true, synonyms: ["mail toplam kg", "toplam agirlik"] },
    { key: "erp_kg", label: "ERP Toplam KG", type: "number", strict: true, synonyms: ["erp kg", "erp toplam"] },
    { key: "durum", label: "Durum", type: "text", strict: true, synonyms: ["kontrol durumu", "agirlik durumu"] },
    { key: "aciklama", label: "Açıklama", type: "text", strict: true, synonyms: ["not", "notlar"] },
  ],
};
TARGETS.push(AGIRLIK_TARGET);

/* Sac sipariş mailleri ve ağırlıksız ek kesimler: iş emrine bağlanabilen ama kendi başına liste olan kayıtlar */
TARGETS.push({
  key: "sac_siparisleri",
  label: "Sac Sipariş Mailleri (malzeme kg)",
  table: "sac_siparisleri",
  updateExisting: true,
  hint: ["Mail tarihi"],
  dedupeKeys: ["mail_tarihi", "musteri", "siparis", "imalat_no"],
  fields: [
    { key: "mail_tarihi", label: "Mail tarihi", type: "date", required: true, synonyms: ["mail", "tarih", "siparis tarihi"] },
    { key: "musteri", label: "Müşteri", type: "text", required: true, synonyms: ["musteri adi", "cari", "firma"] },
    { key: "siparis", label: "Sipariş", type: "text", strict: true, synonyms: ["siparis aciklamasi", "urun", "konu"] },
    { key: "arac_adedi", label: "Araç adedi", type: "number", strict: true, synonyms: ["arac adet", "adet", "takim"] },
    { key: "imalat_no", label: "İmalat no", type: "text", strict: true, synonyms: ["imalat numarasi", "uretim no"] },
    { key: "siyah_sac_kg", label: "Siyah sac kg", type: "number", strict: true, synonyms: ["siyah sac", "sac kg"] },
    { key: "mc700_strenx_kg", label: "MC700 kg", type: "number", strict: true, synonyms: ["mc700", "strenx"] },
    { key: "hardox_kg", label: "Hardox/NM450 kg", type: "number", strict: true, synonyms: ["hardox", "nm450"] },
    { key: "crni_kg", label: "Paslanmaz kg", type: "number", strict: true, synonyms: ["paslanmaz", "crni"] },
    { key: "aluminyum_kg", label: "Alüminyum kg", type: "number", strict: true, synonyms: ["aluminyum", "alu"] },
    { key: "diger_kg", label: "Diğer kg", type: "number", strict: true, synonyms: ["diger"] },
    { key: "toplam_kg", label: "Toplam kg", type: "number", strict: true, synonyms: ["toplam agirlik"] },
    { key: "notlar", label: "Not", type: "text", strict: true, synonyms: ["notlar", "aciklama"] },
  ],
});
TARGETS.push({
  key: "ek_kesimler",
  label: "Ağırlıksız Ek Kesimler",
  table: "ek_kesimler",
  updateExisting: true,
  hint: ["Kalınlık / malzeme"],
  dedupeKeys: ["mail_tarihi", "proje", "parca", "adet_metni"],
  fields: [
    { key: "mail_tarihi", label: "Mail tarihi", type: "date", required: true, synonyms: ["mail", "tarih"] },
    { key: "proje", label: "Proje", type: "text", required: true, synonyms: ["proje adi", "musteri", "is"] },
    { key: "parca", label: "Parça", type: "text", strict: true, synonyms: ["parca adi", "parca kodu"] },
    { key: "adet_metni", label: "Adet", type: "text", strict: true, synonyms: ["miktar", "adedi"] },
    { key: "kalinlik_malzeme", label: "Kalınlık / malzeme", type: "text", strict: true, synonyms: ["kalinlik", "malzeme"] },
  ],
});

/** Excel'deki İmalat Durumu -> uygulamadaki üretim durumu. Ekranda kullanıcı değiştirebilir. */
export type StatusRule = { durum: string; yuzde: number | null };
export const APP_STATUSES = ["Beklemede", "Üretime Alındı", "Üretime Başlandı", "Devam Ediyor", "Tamamlandı", "Sevk Edildi", "İptal"];
export const DEFAULT_STATUS_MAP: Record<string, StatusRule> = {
  // Excel'de henüz üretimde olmayan kayıt: uygulamada "Beklemede" (üretime alınmadı) olarak açılır
  "siparis": { durum: "Beklemede", yuzde: 0 },
  "projeye alindi": { durum: "Beklemede", yuzde: 0 },
  "uretimde": { durum: "Devam Ediyor", yuzde: null },
  "uretim tamamlandi": { durum: "Tamamlandı", yuzde: 100 },
  "tamamlandi": { durum: "Tamamlandı", yuzde: 100 },
  "iptal edildi": { durum: "İptal", yuzde: null },
};

export type ImalatOpts = {
  /** STAR26490 -> 26490 (uygulamanın kendi ürettiği numara biçimi) */
  stripPrefix: boolean;
  /** Uyarılı satırlar da aktarılsın */
  includeHeld: boolean;
  statusMap: Record<string, StatusRule>;
  /** false ise Toplam KG yazılmaz (ağırlıklar Ağırlık Detayı sayfasından alınacaksa) */
  kgYaz?: boolean;
};

export type Msg = { lvl: "block" | "hold" | "info"; text: string };
export type RowReport = { excelRow: number; isEmri: string; status: "ok" | "hold" | "block"; msgs: Msg[] };

export type OrderRec = {
  is_emri_no: string;
  siparis_no: string;
  proje_adi: string;
  musteri: string;
  urun_tipi: string;
  adet: number | null;
  siparis_tarihi: string | null;
  termin_tarihi: string | null;
  toplam_kg: number | null;
  siyah_sac_kg: number | null;
  hardox_kg: number | null;
  mc700_strenx_kg: number | null;
  aluminyum_kg: number | null;
  crni_kg: number | null;
  talasli_imalat_kg: number | null;
  diger_kg: number | null;
  ms: string;
  ulke: string;
  sac_kesim_talep_tarihi: string | null;
  tedarik_termin_tarihi: string | null;
  proje_parca_kodu: string;
  plan_baslama_tarihi: string | null;
  plan_bitis_tarihi: string | null;
};
export const MATERIAL_FIELDS = ["siyah_sac_kg", "hardox_kg", "mc700_strenx_kg", "aluminyum_kg", "crni_kg", "talasli_imalat_kg", "diger_kg"] as const;
/** Excel'de doluysa mevcut kaydın üzerine yazılan ek sipariş alanları */
export const EK_ALANLAR = ["ms", "ulke", "sac_kesim_talep_tarihi", "tedarik_termin_tarihi", "proje_parca_kodu", "plan_baslama_tarihi", "plan_bitis_tarihi"] as const;
export type UnitRec = {
  uretim_no: string;
  orderRef: string; // is_emri_no|siparis_no
  uretim_durumu: string;
  uretim_yuzdesi: number | null;
  baslama_tarihi: string | null;
  bitis_tarihi: string | null;
};

/** "STAR26490 - STAR26491", "250132 - 250133", "STAR26460" -> numara listesi. Metin ("FASON ÜRETİM") için kind:"text". */
export function expandImalatNo(v: unknown): { kind: "empty" | "text" | "ok" | "bad"; units: string[]; why?: string } {
  const s = String(v ?? "").trim();
  if (!s) return { kind: "empty", units: [] };
  let m = s.match(/^([A-Za-z]*)(\d+)\s*[-–]\s*([A-Za-z]*)(\d+)$/);
  if (m) {
    const [, p1, a, p2, b] = m;
    if (p2 && p2.toUpperCase() !== p1.toUpperCase()) return { kind: "bad", units: [], why: `İmalat No önekleri farklı: "${s}"` };
    const from = Number(a), to = Number(b);
    if (to < from) return { kind: "bad", units: [], why: `İmalat No aralığı ters: "${s}"` };
    if (to - from + 1 > 500) return { kind: "bad", units: [], why: `İmalat No aralığı çok geniş: "${s}"` };
    const w = a.length;
    return { kind: "ok", units: Array.from({ length: to - from + 1 }, (_, i) => p1 + String(from + i).padStart(w, "0")) };
  }
  m = s.match(/^([A-Za-z]*)(\d+)$/);
  if (m) return { kind: "ok", units: [s] };
  return { kind: "text", units: [] };
}

const digitsOnly = (s: string) => s.replace(/\D/g, "");
export const unitKey = (no: string, strip: boolean) => (strip ? digitsOnly(no) : no.trim().toUpperCase());

/** Malzeme ağırlığı: sıfırdan büyük geçerli sayı ya da null (boş/0 hücre mevcut değeri silmez). */
function matKg(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export function buildImalat(rows: unknown[][], headerIdx: number, mapping: ColumnMapping, opts: ImalatOpts) {
  const recs = buildRecords(IMALAT_TARGET, rows, headerIdx, mapping);
  const orders: { rec: OrderRec; excelRow: number; held: boolean }[] = [];
  const units: { rec: UnitRec; excelRow: number; held: boolean }[] = [];
  const reports: RowReport[] = [];
  const seenOrder = new Map<string, number>();
  const seenUnit = new Map<string, number>();
  const excelStatuses = new Set<string>();

  const kgs = recs.map((r) => Number(r.record.toplam_kg)).filter((n) => n > 0).sort((a, b) => a - b);
  const medianKg = kgs.length ? kgs[Math.floor(kgs.length / 2)] : 0;

  for (const r of recs) {
    const c = r.record;
    const msgs: Msg[] = [];
    r.problems.forEach((t) => msgs.push({ lvl: "block", text: t }));
    r.notes.forEach((t) => msgs.push({ lvl: "info", text: t }));

    const isEmri = String(c.is_emri_no ?? "").replace(/\s+/g, " ").trim();
    const ex = expandImalatNo(c.imalat_no);
    if (ex.kind === "bad") msgs.push({ lvl: "block", text: ex.why || "İmalat No okunamadı" });
    if (ex.kind === "text") msgs.push({ lvl: "info", text: `İmalat No sayı içermiyor ("${String(c.imalat_no)}"): sipariş eklenir, üretim kaydı oluşturulmaz` });
    if (ex.kind === "empty") msgs.push({ lvl: "info", text: "İmalat No boş: sipariş eklenir, üretim kaydı oluşturulmaz" });

    const rawStatus = String(c.durum ?? "").trim();
    const rule = rawStatus ? opts.statusMap[normalize(rawStatus)] : undefined;
    if (rawStatus) excelStatuses.add(rawStatus);
    if (!rawStatus) msgs.push({ lvl: "block", text: "İmalat Durumu boş" });
    else if (!rule) msgs.push({ lvl: "info", text: `İmalat Durumu tanınmadı ("${rawStatus}"): sipariş güncellenir, üretim kayıtlarının durumu değişmez. Doğrusunu kontrol edin` });

    const takim = c.takim === null || c.takim === "" ? null : Number(c.takim);
    if (ex.kind === "ok" && takim !== null && ex.units.length !== takim)
      msgs.push({ lvl: "hold", text: `Takım (${takim}) ile İmalat No aralığı (${ex.units.length} adet) uyuşmuyor` });

    const yy = isEmri.match(/^[A-Za-z]+(\d{2})/);
    const sy = typeof c.siparis_tarihi === "string" ? Number(c.siparis_tarihi.slice(0, 4)) : 0;
    if (yy && sy) {
      const gap = 2000 + Number(yy[1]) - sy;
      if (gap >= 2) msgs.push({ lvl: "hold", text: `Sipariş tarihi ${sy}, iş emri ise 20${yy[1]} yılına ait; tarih hatalı olabilir` });
    }
    if (rule && rule.durum === "Tamamlandı" && !c.bitis) msgs.push({ lvl: "info", text: "Tamamlandı görünüyor ama Proje Bitiş tarihi boş" });
    const kg = Number(c.toplam_kg);
    const kgSuspect = !!medianKg && kg > medianKg * 50;
    if (kgSuspect) msgs.push({ lvl: "info", text: `Toplam KG şüpheli (${kg}, ortanca ${medianKg}); bu değer yazılmaz, kaynağı kontrol edin` });
    if (rule && rule.durum === "İptal") msgs.push({ lvl: "info", text: "İptal edilmiş iş emri: üretim kayıtları İptal olarak işaretlenir" });
    {
      const bugun = new Date();
      const limitGun = new Date(bugun.getFullYear(), bugun.getMonth(), bugun.getDate() + 7).toISOString().slice(0, 10);
      if (typeof c.siparis_tarihi === "string" && c.siparis_tarihi > limitGun)
        msgs.push({ lvl: "info", text: `Sipariş tarihi ileri bir tarih (${c.siparis_tarihi}): kontrol edin` });
      if (typeof c.siparis_tarihi === "string" && typeof c.termin_tarihi === "string" && c.termin_tarihi < c.siparis_tarihi)
        msgs.push({ lvl: "info", text: `Teslim tarihi (${c.termin_tarihi}) sipariş tarihinden (${c.siparis_tarihi}) önce: kontrol edin` });
    }

    const siparisNo = ex.kind === "ok" ? unitKey(ex.units[0], opts.stripPrefix) : isEmri;
    const orderRef = isEmri + "|" + siparisNo;

    if (isEmri) {
      if (seenOrder.has(orderRef)) msgs.push({ lvl: "block", text: `Aynı iş emri ve imalat numarası Excel'de satır ${seenOrder.get(orderRef)} ile tekrar ediyor` });
      else seenOrder.set(orderRef, r.excelRow);
    }
    if (ex.kind === "ok") {
      for (const u of ex.units) {
        const k = unitKey(u, opts.stripPrefix);
        if (seenUnit.has(k) && seenUnit.get(k) !== r.excelRow)
          msgs.push({ lvl: "block", text: `İmalat numarası ${u} satır ${seenUnit.get(k)} ile çakışıyor` });
      }
    }

    const blocked = msgs.some((m) => m.lvl === "block");
    const hold = !blocked && msgs.some((m) => m.lvl === "hold") && !opts.includeHeld;
    reports.push({ excelRow: r.excelRow, isEmri, status: blocked ? "block" : hold ? "hold" : "ok", msgs });
    if (blocked) continue;
    if (ex.kind === "ok") for (const u of ex.units) seenUnit.set(unitKey(u, opts.stripPrefix), r.excelRow);

    orders.push({
      excelRow: r.excelRow,
      held: hold,
      rec: {
        is_emri_no: isEmri,
        siparis_no: siparisNo,
        proje_adi: String(c.proje_adi ?? ""),
        musteri: String(c.musteri ?? ""),
        urun_tipi: String(c.urun_tipi ?? ""),
        adet: takim,
        siparis_tarihi: (c.siparis_tarihi as string) || null,
        termin_tarihi: (c.termin_tarihi as string) || null,
        toplam_kg: opts.kgYaz !== false && Number.isFinite(kg) && kg > 0 && !kgSuspect ? kg : null,
        siyah_sac_kg: matKg(c.siyah_sac_kg),
        hardox_kg: matKg(c.hardox_kg),
        mc700_strenx_kg: matKg(c.mc700_strenx_kg),
        aluminyum_kg: matKg(c.aluminyum_kg),
        crni_kg: matKg(c.crni_kg),
        talasli_imalat_kg: matKg(c.talasli_imalat_kg),
        diger_kg: matKg(c.diger_kg),
        ms: String(c.ms ?? "").trim(),
        ulke: String(c.ulke ?? "").trim(),
        sac_kesim_talep_tarihi: (c.sac_kesim_talep_tarihi as string) || null,
        tedarik_termin_tarihi: (c.tedarik_termin_tarihi as string) || null,
        proje_parca_kodu: String(c.proje_parca_kodu ?? "").trim(),
        plan_baslama_tarihi: (c.plan_baslama_tarihi as string) || null,
        plan_bitis_tarihi: (c.plan_bitis_tarihi as string) || null,
      },
    });
    if (ex.kind === "ok" && rule) {
      for (const u of ex.units) {
        units.push({
          excelRow: r.excelRow,
          held: hold,
          rec: {
            uretim_no: opts.stripPrefix ? digitsOnly(u) : u,
            orderRef,
            uretim_durumu: rule.durum,
            uretim_yuzdesi: rule.yuzde,
            baslama_tarihi: (c.baslama as string) || null,
            bitis_tarihi: (c.bitis as string) || null,
          },
        });
      }
    }
  }
  return { orders, units, reports, excelStatuses: [...excelStatuses] };
}

/** conflict: sistemde dolu bir ağırlık/malzeme değeri Excel'dekinden farklı. Varsayılan olarak yazılmaz, raporlanır. */
export type Change = { field: string; from: unknown; to: unknown; conflict?: boolean };
export type PlanOp<T> = { op: "new" | "update" | "same"; rec: T; excelRow: number; held: boolean; existingId?: string; changes: Change[] };

const eqv = (a: unknown, b: unknown) => String(a ?? "").trim() === String(b ?? "").trim();
const orderRef = (r: { is_emri_no: string; siparis_no: string }) => r.is_emri_no + "|" + r.siparis_no;

/** Ağırlık/malzeme alanlarında çakışma: sistemde dolu (>0) değer var ve Excel farklı (>1 kg ya da boşaltma). */
const KG_ALANLARI_SET = new Set<string>(["toplam_kg", "siyah_sac_kg", "hardox_kg", "mc700_strenx_kg", "aluminyum_kg", "crni_kg", "diger_kg"]);
export function kgCakismasi(field: string, from: unknown, to: unknown): boolean {
  if (!KG_ALANLARI_SET.has(field)) return false;
  const A = from === null || from === undefined || from === "" ? 0 : Number(from);
  const B = to === null || to === undefined || to === "" ? 0 : Number(to);
  return A > 0 && Math.abs(A - B) > 1;
}

export type ExistingOrder = Partial<OrderRec> & { id: string };
export type ExistingUnit = { id: string; customer_order_id?: string | null; project_id?: string | null; uretim_no?: string | null; uretim_durumu?: string; uretim_yuzdesi?: number | null; baslama_tarihi?: string | null; bitis_tarihi?: string | null };

/**
 * Mevcut kayıtlarla karşılaştırır. Yazmaz, yalnızca ne olacağını söyler.
 * Kurallar:
 *  - Sipariş eşleşmesi: (İş Emri No + Sipariş No). İş Emri No'su henüz olmayan eski kayıt, Sipariş No aynıysa aynı kayıt sayılır.
 *  - Üretim eşleşmesi: İmalat numarası.
 *  - Excel'de dolu olan değer sistemdekinin üzerine yazar; Excel'de boş olan sistemdeki değeri silmez.
 *  - Sistemde "Sevk Edildi" olan üretim kaydı, Excel "Tamamlandı" dese de geri alınmaz.
 *  - Sorumlu, notlar ve son aşama alanlarına dokunulmaz.
 *  - Aşama kaydı olan üretim kaydında durum ve yüzde Excel'den değişmez (tarihler değişir).
 */
export function planUpsert(
  built: ReturnType<typeof buildImalat>,
  existingOrders: ExistingOrder[],
  existingUnits: ExistingUnit[],
  opts: ImalatOpts,
  /** Aşama kaydı olan üretim kayıtlarının id'leri: bunların durum ve yüzdesi Excel ile değişmez */
  asamaliIdler: Set<string> = new Set()
) {
  // Sipariş eşleşmesi (ERP'lerdeki "dış anahtar" mantığı): önce İş Emri No, sonra imalat numaraları,
  // son olarak iş emri numarası olmayan eski/elle girilmiş kayıtlar (sipariş no ya da proje + adet).
  const unitOwner = new Map<string, string>();
  existingUnits.forEach((e) => {
    const owner = e.customer_order_id || e.project_id;
    if (e.uretim_no && owner) unitOwner.set(unitKey(String(e.uretim_no), opts.stripPrefix), String(owner));
  });
  const used = new Set<string>();
  const findOrder = (o: (typeof built.orders)[number]): ExistingOrder | undefined => {
    const free = (list: ExistingOrder[]) => list.filter((e) => !used.has(e.id));
    const ie = o.rec.is_emri_no;
    if (ie) {
      let list = free(existingOrders.filter((e) => e.is_emri_no && eqv(e.is_emri_no, ie)));
      if (list.length > 1) {
        const n1 = list.filter((e) => eqv(e.siparis_no, o.rec.siparis_no));
        const n2 = list.filter((e) => eqv(e.proje_adi, o.rec.proje_adi) && Number(e.adet) === Number(o.rec.adet));
        list = n1.length ? n1 : n2.length ? n2 : list;
      }
      if (list.length) return list[0];
    }
    const owners = new Set<string>();
    built.units.filter((u) => u.rec.orderRef === orderRef(o.rec)).forEach((u) => {
      const w = unitOwner.get(unitKey(u.rec.uretim_no, opts.stripPrefix));
      if (w) owners.add(w);
    });
    if (owners.size === 1) {
      const w = [...owners][0];
      const e = existingOrders.find((x) => String(x.id) === w && !used.has(x.id));
      if (e && (!e.is_emri_no || !ie)) return e;
    }
    const eski = free(existingOrders.filter((e) => !e.is_emri_no));
    return (
      eski.find((e) => eqv(e.siparis_no, o.rec.siparis_no)) ||
      (o.rec.proje_adi ? eski.find((e) => eqv(e.proje_adi, o.rec.proje_adi) && Number(e.adet) === Number(o.rec.adet)) : undefined)
    );
  };

  const orderOps: PlanOp<OrderRec>[] = built.orders.map((o) => {
    const hit = findOrder(o);
    if (!hit) return { op: "new", rec: o.rec, excelRow: o.excelRow, held: o.held, changes: [] };
    used.add(hit.id);
    const changes: Change[] = [];
    if (!hit.is_emri_no) changes.push({ field: "is_emri_no", from: "", to: o.rec.is_emri_no });
    (["musteri", "urun_tipi", "proje_adi", "adet", "siparis_tarihi", "termin_tarihi", "toplam_kg", ...MATERIAL_FIELDS, ...EK_ALANLAR] as const).forEach((f) => {
      const nv = o.rec[f];
      if (nv === null || nv === "" || nv === undefined) return;
      if (KG_ALANLARI_SET.has(f)) {
        if (kgCakismasi(f, hit[f], nv)) changes.push({ field: f, from: hit[f] ?? "", to: nv, conflict: true });
        else if (!(Number(hit[f] ?? 0) > 0) || false) {
          if (Number(nv) > 0) changes.push({ field: f, from: hit[f] ?? "", to: nv });
        }
        return;
      }
      if (!eqv(hit[f], nv)) changes.push({ field: f, from: hit[f] ?? "", to: nv });
    });
    return { op: changes.length ? "update" : "same", rec: o.rec, excelRow: o.excelRow, held: o.held, existingId: hit.id, changes };
  });
  const orderIdOf = new Map<string, string>();
  orderOps.forEach((x) => x.existingId && orderIdOf.set(orderRef(x.rec), x.existingId));
  // İmalat numarası henüz atanmamış (elle girilmiş) üretim kayıtları: Excel numaraları sırayla bunlara verilir
  const numarasiz = new Map<string, ExistingUnit[]>();
  existingUnits.forEach((e) => {
    const owner = String(e.customer_order_id || e.project_id || "");
    if (owner && (!String(e.uretim_no ?? "").trim() || /^(STR|STOK)/i.test(String(e.uretim_no).trim()))) numarasiz.set(owner, [...(numarasiz.get(owner) || []), e]);
  });

  const byKey = new Map<string, ExistingUnit>();
  existingUnits.forEach((e) => e.uretim_no && byKey.set(unitKey(String(e.uretim_no), opts.stripPrefix), e));

  const unitOps: PlanOp<UnitRec>[] = built.units.map((u) => {
    let hit = byKey.get(unitKey(u.rec.uretim_no, opts.stripPrefix));
    const numaraDegisti: Change[] = [];
    if (!hit) {
      const havuz = numarasiz.get(orderIdOf.get(u.rec.orderRef) || "");
      if (havuz && havuz.length) {
        hit = havuz.shift();
        numaraDegisti.push({ field: "uretim_no", from: "", to: u.rec.uretim_no });
      }
    }
    if (!hit) return { op: "new", rec: { ...u.rec, uretim_yuzdesi: u.rec.uretim_yuzdesi ?? 0 }, excelRow: u.excelRow, held: u.held, changes: [] };
    const changes: Change[] = [...numaraDegisti];
    const shipped = hit.uretim_durumu === "Sevk Edildi" && u.rec.uretim_durumu === "Tamamlandı";
    // Aşama diyagramıyla yönetilen kayıtta durum ve yüzde sistemden gelir; Excel'e bırakılmaz.
    const asamali = asamaliIdler.has(String(hit.id));
    if (!shipped && !asamali) {
      const hitAlindi = uretimeAlindiMi(hit.uretim_durumu);
      const recAlindi = uretimeAlindiMi(u.rec.uretim_durumu);
      // Excel "henüz üretimde değil" derken sistemde üretime alınmış kayıt geri çekilmez; ikisi de beklemedeyse fark sayılmaz
      const geriCekme = hitAlindi && !recAlindi && u.rec.uretim_durumu !== "İptal";
      const ikisiBekliyor = !hitAlindi && !recAlindi && u.rec.uretim_durumu !== "İptal" && hit.uretim_durumu !== "İptal";
      if (!geriCekme && !ikisiBekliyor && !eqv(hit.uretim_durumu, u.rec.uretim_durumu)) changes.push({ field: "uretim_durumu", from: hit.uretim_durumu ?? "", to: u.rec.uretim_durumu });
      if (!geriCekme && u.rec.uretim_yuzdesi !== null && Number(hit.uretim_yuzdesi ?? 0) !== u.rec.uretim_yuzdesi)
        changes.push({ field: "uretim_yuzdesi", from: hit.uretim_yuzdesi ?? 0, to: u.rec.uretim_yuzdesi });
    }
    if (u.rec.baslama_tarihi && !eqv(hit.baslama_tarihi, u.rec.baslama_tarihi)) changes.push({ field: "baslama_tarihi", from: hit.baslama_tarihi ?? "", to: u.rec.baslama_tarihi });
    if (u.rec.bitis_tarihi && !eqv(hit.bitis_tarihi, u.rec.bitis_tarihi)) changes.push({ field: "bitis_tarihi", from: hit.bitis_tarihi ?? "", to: u.rec.bitis_tarihi });
    return { op: changes.length ? "update" : "same", rec: u.rec, excelRow: u.excelRow, held: u.held, existingId: hit.id, changes };
  });

  return { orderOps, unitOps };
}


/* =====================================================================
 * AĞIRLIK DETAYI planı
 * Kurallar:
 *  - Durum "Uyumlu", "Dolduruldu" ya da "Uyuşmuyor" ve mail Toplam kg > 0: doğrulanmış mail ağırlığı yazılır
 *    ("Uyumlu"da sistemdeki dolu Toplam KG korunur; Toplam KG ve malzeme kırılımı; mailde olmayan malzeme alanı boşaltılır ki toplam tutsun). Talaşlı imalat kg'a dokunulmaz.
 *    "Uyuşmuyor" ise ERP ile mail farkı Kg Notu alanına yazılır.
 *  - Durum "Yalnız ERP": sistemde Toplam KG boşsa ERP değeri yazılır, doluysa dokunulmaz.
 *  - Durum "Ağırlık yok" ya da başka: dokunulmaz.
 * ===================================================================== */
export const MAIL_MALZEME = ["siyah_sac_kg", "mc700_strenx_kg", "hardox_kg", "crni_kg", "aluminyum_kg", "diger_kg"] as const;

export type AgirlikRec = {
  is_emri_no: string;
  proje_adi: string;
  mode: "mail" | "erp" | "yok";
  durum: string;
  toplam_kg: number | null;
  erp_kg: number | null;
  malzeme: Record<(typeof MAIL_MALZEME)[number], number | null>;
  kg_notu: string;
};

export function buildAgirlik(rows: unknown[][], headerIdx: number, mapping: ColumnMapping) {
  const recs = buildRecords(AGIRLIK_TARGET, rows, headerIdx, mapping);
  const out: { rec: AgirlikRec; excelRow: number }[] = [];
  const reports: RowReport[] = [];
  for (const r of recs) {
    const c = r.record;
    const msgs: Msg[] = [];
    r.problems.forEach((t) => msgs.push({ lvl: "block", text: t }));
    const isEmri = String(c.is_emri_no ?? "").replace(/\s+/g, " ").trim();
    const durum = normalize(c.durum);
    const mail = matKg(c.toplam_kg);
    const erp = matKg(c.erp_kg);
    let mode: AgirlikRec["mode"] = "yok";
    if (["uyumlu", "dolduruldu", "uyusmuyor"].includes(durum) && mail) mode = "mail";
    else if (durum === "yalniz erp" && erp) mode = "erp";
    else if (durum && !["agirlik yok", "uyumlu", "dolduruldu", "uyusmuyor", "yalniz erp"].includes(durum))
      msgs.push({ lvl: "info", text: `Durum tanınmadı ("${String(c.durum)}"): bu satıra dokunulmaz` });
    const malzeme = {} as AgirlikRec["malzeme"];
    MAIL_MALZEME.forEach((k) => (malzeme[k] = matKg(c[k])));
    if (mode === "mail") {
      const sum = MAIL_MALZEME.reduce((t, k) => t + (malzeme[k] ?? 0), 0);
      if (sum > 0 && Math.abs(sum - (mail as number)) > Math.max(1, (mail as number) * 0.01))
        msgs.push({ lvl: "info", text: `Malzeme toplamı (${Math.round(sum)}) ile Toplam kg (${Math.round(mail as number)}) uyuşmuyor` });
    }
    let kg_notu = "";
    if (durum === "uyusmuyor" && mail) {
      kg_notu = `Mail ${mail} kg, ERP ${erp ?? "boş"} kg. ${String(c.aciklama ?? "").trim()}`.trim().slice(0, 400);
    }
    const blocked = msgs.some((m) => m.lvl === "block");
    reports.push({ excelRow: r.excelRow, isEmri, status: blocked ? "block" : "ok", msgs });
    if (blocked) continue;
    out.push({
      excelRow: r.excelRow,
      rec: { is_emri_no: isEmri, proje_adi: String(c.proje_adi ?? "").trim(), mode, durum: String(c.durum ?? ""), toplam_kg: mail, erp_kg: erp, malzeme, kg_notu },
    });
  }
  return { rows: out, reports };
}

export type AgirlikOp = { op: "update" | "same" | "missing" | "skip"; rec: AgirlikRec; excelRow: number; existingId?: string; changes: Change[] };

export function planAgirlik(built: ReturnType<typeof buildAgirlik>, existing: ExistingOrder[]): AgirlikOp[] {
  const ops: AgirlikOp[] = [];
  for (const x of built.rows) {
    if (x.rec.mode === "yok") {
      ops.push({ op: "skip", rec: x.rec, excelRow: x.excelRow, changes: [] });
      continue;
    }
    let hits = existing.filter((e) => eqv(e.is_emri_no, x.rec.is_emri_no));
    if (hits.length > 1 && x.rec.proje_adi) {
      const narrow = hits.filter((e) => eqv(e.proje_adi, x.rec.proje_adi));
      if (narrow.length) hits = narrow;
    }
    if (!hits.length) {
      ops.push({ op: "missing", rec: x.rec, excelRow: x.excelRow, changes: [] });
      continue;
    }
    for (const hit of hits) {
      const changes: Change[] = [];
      const num = (v: unknown) => (v === null || v === undefined || v === "" ? null : Number(v));
      const same = (a: unknown, b: unknown) => {
        const A = num(a), B = num(b);
        return A === null || B === null ? A === B : Math.abs(A - B) < 0.005;
      };
      if (x.rec.mode === "mail") {
        // "Uyumlu" (fark en çok %2): sistemde dolu olan hassas toplam korunur; yalnız malzeme kırılımı eklenir
        const koru = normalize(x.rec.durum) === "uyumlu" && Number(hit.toplam_kg) > 0;
        if (!koru && !same(hit.toplam_kg, x.rec.toplam_kg)) changes.push({ field: "toplam_kg", from: hit.toplam_kg ?? "", to: x.rec.toplam_kg, conflict: kgCakismasi("toplam_kg", hit.toplam_kg, x.rec.toplam_kg) });
        for (const k of MAIL_MALZEME) {
          const nv = x.rec.malzeme[k];
          if (!same(hit[k], nv)) changes.push({ field: k, from: hit[k] ?? "", to: nv, conflict: kgCakismasi(k, hit[k], nv) });
        }
        if (x.rec.kg_notu && !eqv((hit as any).kg_notu, x.rec.kg_notu)) changes.push({ field: "kg_notu", from: (hit as any).kg_notu ?? "", to: x.rec.kg_notu });
      } else if (x.rec.mode === "erp") {
        if (hit.toplam_kg === null || hit.toplam_kg === undefined || (hit.toplam_kg as unknown) === "")
          changes.push({ field: "toplam_kg", from: "", to: x.rec.erp_kg });
      }
      ops.push({ op: changes.length ? "update" : "same", rec: x.rec, excelRow: x.excelRow, existingId: hit.id, changes });
    }
  }
  return ops;
}


/** "26060-26063 + stok", "250203-250204", "26043" -> ["26060","26061","26062","26063"]; yalnız rakamlar, öneksiz */
export function imalatNumaralari(v: unknown): string[] {
  const t = String(v ?? "");
  const out: string[] = [];
  const re = /(\d{4,7})\s*[-–]\s*(?:[A-Za-z]*)(\d{4,7})|(\d{4,7})/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    if (m[3]) out.push(m[3]);
    else {
      const a = Number(m[1]), b = Number(m[2]);
      if (b >= a && b - a < 500) for (let i = a; i <= b; i++) out.push(String(i).padStart(m[1].length, "0"));
      else out.push(m[1], m[2]);
    }
  }
  return out;
}
