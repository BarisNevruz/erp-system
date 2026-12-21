// Veritabanı proxy'sinin yetki kuralları. Saf fonksiyonlar: sunucuda /api/db kullanır, testle doğrulanır.
import type { Rol } from "@/lib/roller";

export type Eylem = "select" | "insert" | "update" | "delete" | "upsert";
export type Cagri = [string, unknown[]];

export const EYLEMLER: readonly string[] = ["select", "insert", "update", "delete", "upsert"];

// Eylemden sonra gelebilen filtre ve düzenleyici yöntemler.
export const FILTRELER: readonly string[] = [
  "eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is", "in",
  "contains", "containedBy", "not", "or", "filter", "match",
];
export const DUZENLEYICILER: readonly string[] = ["order", "limit", "range", "single", "maybeSingle"];

// Tarayıcıdan hiçbir rolün erişemeyeceği tablolar.
const YASAK = new Set(["kullanici_sifreleri"]);

// Sadece Yönetici'nin yazabildiği tablolar.
const SADECE_YONETICI_YAZAR = new Set(["profiles", "users_role"]);

// Sadece Yönetici'nin okuyabildiği tablolar.
const SADECE_YONETICI_OKUR = new Set(["users_role"]);

// İletişim bilgisi içeren tablolar: Görüntüleyici ve Kalite okuyamaz, Operatör yalnız WhatsApp gruplarını okur.
const ILETISIM = new Set(["mail_contacts", "mail_groups", "mail_recipients", "whatsapp_contacts", "whatsapp_groups"]);

// Uygulamanın kullandığı tüm tablolar. Listede olmayan tabloya hiç erişilmez.
export const TABLOLAR = new Set([
  "customer_list", "customer_orders", "daily_activities", "decisions", "kaynakli_hesaplar",
  "mail_contacts", "mail_groups", "mail_recipients", "meeting_decisions", "product_types",
  "production_area_entries", "production_assignments", "production_plan_tasks",
  "production_progress", "production_projects", "production_tracking", "production_workers",
  "profil_kesim_hesaplar", "profiles", "project_orders", "users_role",
  "whatsapp_contacts", "whatsapp_groups",
]);

// Operatör'ün yazabildiği tablolar ve eylemler: üretim ilerlemesi, günlük faaliyet, üretim aşama kaydı.
const OPERATOR_YAZAR: Record<string, readonly Eylem[]> = {
  daily_activities: ["insert", "update"],
  production_tracking: ["update"],
  production_plan_tasks: ["insert", "update"],
};

export function okuyabilirMi(rol: Rol, tablo: string): boolean {
  if (YASAK.has(tablo) || !TABLOLAR.has(tablo)) return false;
  if (rol === "Yönetici") return true;
  if (SADECE_YONETICI_OKUR.has(tablo)) return false;
  if (ILETISIM.has(tablo)) {
    if (rol === "Mühendis") return true;
    if (rol === "Operatör") return tablo === "whatsapp_groups";
    return false;
  }
  return true;
}

export function yazabilirMi(rol: Rol, tablo: string, eylem: Eylem): boolean {
  if (YASAK.has(tablo) || !TABLOLAR.has(tablo)) return false;
  if (rol === "Yönetici") return true;
  if (SADECE_YONETICI_YAZAR.has(tablo)) return false;
  if (rol === "Mühendis") return true;
  if (rol === "Operatör") return (OPERATOR_YAZAR[tablo] ?? []).includes(eylem);
  return false; // Kalite ve Görüntüleyici yazamaz
}

/** select(...) içindeki gömülü tablo adlarını bulur: "a, b (x, y), c:tablo!fk (z)" -> ["b","tablo"] */
export function gomuluTablolar(sutunlar: string): string[] {
  const out: string[] = [];
  const re = /([A-Za-z_][A-Za-z0-9_]*)\s*(?:![A-Za-z0-9_]+)?\s*\(/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(sutunlar))) out.push(m[1]);
  return out;
}

const SUTUN_KARAKTER = /^[A-Za-z0-9_,*()!.:\s]*$/;

export type Dogrulanmis = {
  tablo: string;
  eylem: Eylem;
  /** profiles okumasında, Yönetici olmayanın yalnız kendi satırını görmesi için true */
  kendiSatiri: boolean;
};

/** İstek biçimini ve yetkiyi doğrular. Hata varsa metin döner. */
export function dogrula(rol: Rol, tablo: unknown, cagrilar: unknown): Dogrulanmis | string {
  if (typeof tablo !== "string" || !/^[a-z_][a-z0-9_]*$/.test(tablo)) return "Geçersiz tablo adı";
  if (!Array.isArray(cagrilar) || cagrilar.length < 1 || cagrilar.length > 40) return "Geçersiz sorgu";

  const cg = cagrilar as unknown[];
  for (const c of cg) {
    if (!Array.isArray(c) || typeof c[0] !== "string" || !Array.isArray(c[1])) return "Geçersiz sorgu adımı";
  }
  const adimlar = cg as Cagri[];

  const eylem = adimlar[0][0];
  if (!EYLEMLER.includes(eylem)) return "Geçersiz işlem";
  const e = eylem as Eylem;

  if (e === "select") {
    if (!okuyabilirMi(rol, tablo)) return "Bu tabloyu okuma yetkiniz yok";
  } else if (!yazabilirMi(rol, tablo, e)) {
    return "Bu işlem için yetkiniz yok";
  }

  let filtreSayisi = 0;
  for (let i = 0; i < adimlar.length; i++) {
    const [ad, arg] = adimlar[i];
    if (i === 0) {
      if (e === "select") {
        const s = arg[0] ?? "*";
        if (typeof s !== "string" || !SUTUN_KARAKTER.test(s)) return "Geçersiz sütun listesi";
        for (const g of gomuluTablolar(s)) {
          if (!okuyabilirMi(rol, g)) return "İlişkili tabloyu okuma yetkiniz yok";
        }
      } else if (e !== "delete") {
        const v = arg[0];
        if (v === null || typeof v !== "object") return "Geçersiz veri";
        if (Array.isArray(v) && v.length > 2000) return "Tek seferde en fazla 2000 kayıt eklenebilir";
      }
      continue;
    }
    if (ad === "select") {
      // insert/update/delete/upsert sonrası dönen satırları istemek için
      if (e === "select") return "Geçersiz sorgu sırası";
      const s = arg[0] ?? "*";
      if (typeof s !== "string" || !SUTUN_KARAKTER.test(s)) return "Geçersiz sütun listesi";
      if (gomuluTablolar(s).length) return "Bu sorguda ilişkili tablo istenemez";
      continue;
    }
    if (FILTRELER.includes(ad)) {
      filtreSayisi++;
      continue;
    }
    if (DUZENLEYICILER.includes(ad)) continue;
    return `İzin verilmeyen sorgu yöntemi: ${ad}`;
  }

  if ((e === "update" || e === "delete") && filtreSayisi === 0) {
    return "Filtresiz güncelleme veya silme yapılamaz";
  }

  return { tablo, eylem: e, kendiSatiri: tablo === "profiles" && rol !== "Yönetici" };
}
