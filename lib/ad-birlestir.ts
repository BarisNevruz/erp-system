/**
 * Müşteri adı ve ürün tipi birleştirme kuralları.
 * Veritabanındaki public.musteri_birlestir / public.urun_birlestir fonksiyonlarının birebir karşılığıdır;
 * Excel önizlemesinin veritabanıyla aynı sonucu göstermesi için kullanılır.
 * Kayıt sırasında asıl birleştirmeyi veritabanı tetikleyicileri yapar (her giriş yolunda çalışır).
 * Kural değiştirilirse ikisi birlikte güncellenmelidir.
 */

export function adNorm(x: string | null | undefined): string {
  return String(x ?? "")
    .replace(/[İıŞşĞğÜüÖöÇç]/g, (c) => "IISSGGUUOOCC"["İıŞşĞğÜüÖöÇç".indexOf(c)])
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const bosluk = (x: string) => x.replace(/\s+/g, " ").trim();

export function urunBirlestir<T extends string | null | undefined>(x: T): T | string {
  if (x === null || x === undefined || String(x).trim() === "") return x;
  const n = adNorm(x);
  if (n.includes("PLATFORM")) return "Platform";
  if (n.includes("KONTEYNER TASIYICI") || /(^| )K T T( |$)/.test(n) || /(^| )KTT( |$)/.test(n)) return "Konteyner Taşıyıcı";
  if (n.includes("ROMORK")) return "Römork";
  if (n.includes("SASI") || n.includes("SASE")) return "Şase";
  if (n.includes("DAMPER")) return "Damper Treyler";
  if (n.includes("SILOBAS")) return "Silobas Treyler";
  if (n.includes("LOWBED")) return "Lowbed Treyler";
  if (n.includes("KAMAG HURDA KASA") || n === "OZEL PROJE") return "Özel Proje";
  if (n.includes("TEKER TABLASI") || n === "YEDEK PARCA") return "Yedek Parça";
  if (n.includes("ARAC USTU KASA")) return "Araç Üstü Kasa";
  return bosluk(String(x));
}

const MUSTERI_KURALLARI: [RegExp, string][] = [
  [/^THTTP|^TURBO( S)? HOET/, "Turbo's Hoet"],
  [/^TMT( |$)/, "TMT"],
  [/^V WALL( |$)/, "V.WALL"],
  [/^REMORQUES( |$)/, "REMORQUES"],
  [/^(DSL|D S L)( |$)/, "DSL"],
  [/^UNIPLAST( |$)/, "UNİPLAST"],
  [/^BASSAMCO( |$)/, "BASSAMCO"],
  [/^MILDNER( |$)/, "MİLDNER"],
  [/^(MIRLOG|MIR GLOBAL)( |$)/, "MİRLOG"],
  [/^PORT ?T?RAILER( |$)/, "PORT TRAİLER"],
  [/^OZGE INSAAT( |$)/, "ÖZGE İNŞAAT"],
  [/^NOATUM( |$)/, "NOATUM"],
  [/^CMV( |$)/, "CMV"],
  [/^BON MARINE( |$)/, "BON MARİNE"],
  [/^SCANSLEP( |$)/, "SCANSLEP"],
  [/^WEIGHTLIFTER( |$)/, "WEIGHTLIFTER"],
  [/^MTDK( |$)/, "MTDK"],
  [/^(LKW )?PAVIC( |$)/, "PAVİC"],
  [/^GERMAIN ARMATURES( |$)/, "GERMAİN ARMATURES"],
  [/^ONE( TRAILER)?( |$)/, "ONE"],
];

export function musteriBirlestir<T extends string | null | undefined>(x: T): T | string {
  if (x === null || x === undefined || String(x).trim() === "") return x;
  const n = adNorm(x);
  for (const [re, ad] of MUSTERI_KURALLARI) if (re.test(n)) return ad;
  return bosluk(String(x));
}
