// Yetki modeli (istemci ve sunucuda ortak).
// Her rolün standart yetkileri vardır; Yönetici bir kullanıcıya bunların üstüne yetki ekleyebilir (ver) veya çıkarabilir (al).
import { ROLLER, type Rol } from "@/lib/roller";

export type YetkiTanim = { anahtar: string; ad: string; aciklama: string; grup: string; devredilemez?: boolean };

export const YETKI_LISTESI: readonly YetkiTanim[] = [
  { anahtar: "disa_aktar", grup: "Çıktı", ad: "Excel / PDF / PowerPoint indirme", aciklama: "Tüm sayfalardaki Excel, PDF, PowerPoint ve yazdırma çıktıları." },
  { anahtar: "liste_suz", grup: "Çıktı", ad: "Listeleri süzme", aciklama: "Tablolarda sütun filtresi kutuları." },
  { anahtar: "kisi_gor", grup: "Kişiler", ad: "Kişileri ve iletişim listelerini görme", aciklama: "Üretim çalışanları, mail ve WhatsApp kişi/grup sayfaları." },
  { anahtar: "kisi_yaz", grup: "Kişiler", ad: "Kişi ekleme, düzenleme, silme", aciklama: "Çalışan, mail ve WhatsApp kişi/grup kayıtlarını değiştirme." },
  { anahtar: "karar_yaz", grup: "Kayıt girişi", ad: "Toplantı kararı girme ve düzenleme", aciklama: "Toplantı ve karar kayıtları." },
  { anahtar: "veri_yaz", grup: "Kayıt girişi", ad: "Sipariş, proje, planlama kaydı girme/düzenleme/silme", aciklama: "Müşteri siparişi, proje siparişi, üretim planı, kapasite ve diğer genel kayıtlar." },
  { anahtar: "uretim_yaz", grup: "Kayıt girişi", ad: "Üretim ilerlemesi ve günlük faaliyet girme", aciklama: "Üretim ilerlemesi, aşama kaydı ve günlük faaliyetler." },
  { anahtar: "excel_yukle", grup: "Kayıt girişi", ad: "Excel'den veri yükleme", aciklama: "Excel Aktar sayfası." },
  { anahtar: "mail_gonder", grup: "İletişim", ad: "Mail gönderme ve taslak oluşturma", aciklama: "Outlook üzerinden mail veya taslak." },
  { anahtar: "kullanici_yonet", grup: "Yönetim", ad: "Ayarlar ve kullanıcı yönetimi", aciklama: "Yalnızca Yönetici rolünde bulunur; başka role verilemez.", devredilemez: true },
];

export const YETKI_ANAHTARLARI: readonly string[] = YETKI_LISTESI.map((y) => y.anahtar);
const DEVREDILEMEZ = new Set(YETKI_LISTESI.filter((y) => y.devredilemez).map((y) => y.anahtar));

const TUMU = YETKI_ANAHTARLARI;

/** Rolün standart yetkileri. */
export const VARSAYILAN_YETKILER: Record<Rol, readonly string[]> = {
  "Yönetici": TUMU,
  "Mühendis": TUMU.filter((k) => k !== "kullanici_yonet"),
  "Operatör": ["disa_aktar", "liste_suz", "uretim_yaz"],
  "Kalite": ["disa_aktar", "liste_suz"],
  "Görüntüleyici": [],
};

export type OzelYetki = { ver?: string[]; al?: string[] };

/** Veritabanındaki serbest JSON'u güvenli biçime çevirir. */
export function ozelYetkiDuzelt(v: unknown): OzelYetki {
  const o = (v && typeof v === "object" ? v : {}) as Record<string, unknown>;
  const liste = (x: unknown) =>
    Array.isArray(x) ? Array.from(new Set(x.filter((s): s is string => typeof s === "string" && YETKI_ANAHTARLARI.includes(s)))) : [];
  return { ver: liste(o.ver), al: liste(o.al) };
}

/** Rol varsayılanı + eklenenler − çıkarılanlar. Devredilemez yetki yalnız Yönetici'de bulunur ve Yönetici'den alınamaz. */
export function etkinYetkiler(rol: Rol, ozel?: unknown): string[] {
  const { ver = [], al = [] } = ozelYetkiDuzelt(ozel);
  const s = new Set<string>(VARSAYILAN_YETKILER[rol]);
  ver.forEach((k) => s.add(k));
  al.forEach((k) => s.delete(k));
  DEVREDILEMEZ.forEach((k) => {
    if (rol === "Yönetici") s.add(k);
    else s.delete(k);
  });
  return Array.from(s);
}

/** Seçilen yetki kutularından, role göre ver/al listesini hesaplar (yalnız farklar saklanır). */
export function ozelYetkiHesapla(rol: Rol, secili: Iterable<string>): OzelYetki {
  const sec = new Set(secili);
  const varsayilan = new Set(VARSAYILAN_YETKILER[rol]);
  const ver: string[] = [];
  const al: string[] = [];
  for (const k of YETKI_ANAHTARLARI) {
    if (DEVREDILEMEZ.has(k)) continue;
    if (sec.has(k) && !varsayilan.has(k)) ver.push(k);
    if (!sec.has(k) && varsayilan.has(k)) al.push(k);
  }
  return { ver, al };
}

export { ROLLER };
