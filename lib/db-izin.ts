// Veritabanı proxy'sinin yetki kuralları. Saf fonksiyonlar: sunucuda /api/db kullanır, testle doğrulanır.

export type Eylem = "select" | "insert" | "update" | "delete" | "upsert";
export type Cagri = [string, unknown[]];

export const EYLEMLER: readonly string[] = ["select", "insert", "update", "delete", "upsert"];

// Eylemden sonra gelebilen filtre ve düzenleyici yöntemler.
export const FILTRELER: readonly string[] = [
  "eq", "neq", "gt", "gte", "lt", "lte", "like", "ilike", "is", "in",
  "contains", "containedBy", "not", "or", "filter", "match",
];
export const DUZENLEYICILER: readonly string[] = ["order", "limit", "range", "single", "maybeSingle"];

// Tarayıcıdan hiçbir kullanıcının erişemeyeceği tablolar.
const YASAK = new Set(["kullanici_sifreleri"]);

// İletişim bilgisi içeren tablolar: okumak için kisi_gor, yazmak için kisi_yaz gerekir.
// Üretim yazma yetkisi olan kullanıcı (Operatör) yalnız WhatsApp gruplarını okuyabilir.
const ILETISIM = new Set(["mail_contacts", "mail_groups", "mail_recipients", "whatsapp_contacts", "whatsapp_groups"]);

// Kişi kayıtları: yazmak için kisi_yaz gerekir.
const KISI_YAZ = new Set([...ILETISIM, "production_workers"]);

// Uygulamanın kullandığı tüm tablolar. Listede olmayan tabloya hiç erişilmez.
export const TABLOLAR = new Set([
  "customer_list", "customer_orders", "daily_activities", "kaynakli_hesaplar",
  "mail_contacts", "mail_groups", "mail_recipients", "meeting_decisions", "product_types",
  "production_area_entries", "production_assignments", "production_plan_tasks",
  "production_progress", "production_projects", "production_tracking", "production_workers",
  "profil_kesim_hesaplar", "profiles", "project_orders", "sac_siparisleri", "ek_kesimler", "mail_kayitlari",
  "whatsapp_contacts", "whatsapp_groups", "degisiklik_gecmisi",
  "resmi_tatiller", "tedarikciler", "is_kollari", "firma_ziyaretleri", "firma_ziyaret_dosyalari", "toplanti_kayitlari",
]);

// uretim_yaz yetkisinin yazabildiği tablolar ve eylemler: günlük faaliyet, üretim aşama kaydı.
const URETIM_YAZAR: Record<string, readonly Eylem[]> = {
  daily_activities: ["insert", "update"],
  production_tracking: ["update"],
  production_plan_tasks: ["insert", "update"],
};

export type Yetkiler = ReadonlySet<string>;

// Değişiklik geçmişi: yalnız yönetici okur, tarayıcıdan hiç kimse yazamaz (kayıtları veritabanı tetikleyicisi tutar).
export const DENETIMLI_TABLOLAR: readonly string[] = ["customer_orders", "production_tracking"];

export function okuyabilirMi(y: Yetkiler, tablo: string): boolean {
  if (YASAK.has(tablo) || !TABLOLAR.has(tablo)) return false;
  if (tablo === "degisiklik_gecmisi") return y.has("kullanici_yonet");
  // Toplantı konuşmaları: yalnız karar girebilenler okur.
  if (tablo === "toplanti_kayitlari") return y.has("karar_yaz");
  // Mail yazışmaları: yalnız sipariş girebilenler okur.
  if (tablo === "mail_kayitlari") return y.has("veri_yaz");
  if (ILETISIM.has(tablo)) {
    if (y.has("kisi_gor")) return true;
    return tablo === "whatsapp_groups" && y.has("uretim_yaz");
  }
  return true; // profiles: yönetici dışında yalnız kendi satırı (route'ta süzülür)
}

export function yazabilirMi(y: Yetkiler, tablo: string, eylem: Eylem): boolean {
  if (YASAK.has(tablo) || !TABLOLAR.has(tablo)) return false;
  if (tablo === "degisiklik_gecmisi") return false;
  // Ziyaret silme ve ekleri (dosyalar) yalnız /api/ziyaret-dosya üzerinden yönetilir; böylece depodaki dosyalar da silinir.
  if (tablo === "firma_ziyaret_dosyalari") return false;
  if (tablo === "firma_ziyaretleri" && eylem === "delete") return false;
  if (tablo === "profiles") return y.has("kullanici_yonet");
  if (KISI_YAZ.has(tablo)) return y.has("kisi_yaz");
  if (tablo === "meeting_decisions") return y.has("karar_yaz");
  // Silme /api/toplanti-ses üzerinden yapılır; böylece sunucudaki ses de silinir.
  if (tablo === "toplanti_kayitlari") return eylem !== "delete" && y.has("karar_yaz");
  if (y.has("veri_yaz")) return true;
  if (y.has("uretim_yaz") && (URETIM_YAZAR[tablo] ?? []).includes(eylem)) return true;
  return false;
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
export function dogrula(y: Yetkiler, tablo: unknown, cagrilar: unknown): Dogrulanmis | string {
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
    if (!okuyabilirMi(y, tablo)) return "Bu tabloyu okuma yetkiniz yok";
  } else if (!yazabilirMi(y, tablo, e)) {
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
          if (!okuyabilirMi(y, g)) return "İlişkili tabloyu okuma yetkiniz yok";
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

  return { tablo, eylem: e, kendiSatiri: tablo === "profiles" && !y.has("kullanici_yonet") };
}
