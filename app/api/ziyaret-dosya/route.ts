// Firma ziyareti ekleri: fotoğraf/belge yükleme, bağlantı alma, silme.
// Dosyalar özel bir depoda tutulur; tarayıcıya yalnız tek dosyaya özel, süreli bağlantı verilir.
// Silinen ek veya ziyaret, depodan da silinir (depoda yetim dosya kalmaz).
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { adminClient } from "@/lib/supabase-admin";
import { kimlikGetir } from "@/lib/yetki-sunucu";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const KOVA = "ziyaret-dosyalari";
const MAX_BOYUT = 4 * 1024 * 1024; // Vercel istek gövdesi sınırı (4,5 MB) altında kalır
const MAX_EK = 30;
const BAGLANTI_SN = 24 * 60 * 60; // bağlantı 24 saat geçerli; her bağlantı yalnız tek bir dosyayı açar
const UZANTILAR = new Set(["jpg", "jpeg", "png", "webp", "gif", "pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "txt", "csv"]);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function hata(mesaj: string, status: number) {
  return NextResponse.json({ error: mesaj }, { status });
}

async function yetkiKontrol(yaz: boolean) {
  const session: any = await getServerSession(authOptions);
  const email = String(session?.user?.email ?? "").trim().toLowerCase();
  if (!email) return { hata: hata("Oturum bulunamadı. Lütfen yeniden giriş yapın.", 401) };
  const kimlik = await kimlikGetir(email);
  if (!kimlik) return { hata: hata("Hesabınız pasif veya tanımlı değil.", 403) };
  if (yaz && !kimlik.yetkiler.has("veri_yaz")) return { hata: hata("Bu işlem için yetkiniz yok.", 403) };
  const db = adminClient();
  if (!db) return { hata: hata("Sunucu anahtarı tanımlı değil.", 503) };
  return { email, db };
}

function guvenliAd(ad: string) {
  const temiz = ad
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ı/g, "i")
    .replace(/[^A-Za-z0-9._-]+/g, "_")
    .replace(/^[_.]+/, "")
    .slice(-80);
  return temiz || "dosya";
}

/** Yükleme: multipart (ziyaret_id + file). */
async function yukle(req: Request) {
  const k = await yetkiKontrol(true);
  if ("hata" in k) return k.hata;
  const { db, email } = k;

  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return hata("Dosya okunamadı. Dosya çok büyük olabilir (en fazla 4 MB).", 400);
  }
  const ziyaretId = String(form.get("ziyaret_id") ?? "");
  const dosya = form.get("file");
  if (!UUID.test(ziyaretId)) return hata("Geçersiz ziyaret.", 400);
  if (!(dosya instanceof File)) return hata("Dosya seçilmedi.", 400);
  if (dosya.size === 0) return hata("Dosya boş.", 400);
  if (dosya.size > MAX_BOYUT) return hata("Dosya en fazla 4 MB olabilir. Fotoğraflar otomatik küçültülür; büyük belgeyi sıkıştırıp tekrar deneyin.", 413);
  const uzanti = (dosya.name.split(".").pop() || "").toLowerCase();
  if (!UZANTILAR.has(uzanti)) return hata("Bu dosya türü eklenemez. İzin verilenler: resim, PDF, Word, Excel, PowerPoint, metin.", 415);

  const { data: z } = await db.from("firma_ziyaretleri").select("id").eq("id", ziyaretId).maybeSingle();
  if (!z) return hata("Ziyaret kaydı bulunamadı.", 404);
  const { count } = await db.from("firma_ziyaret_dosyalari").select("id", { count: "exact", head: true }).eq("ziyaret_id", ziyaretId);
  if ((count ?? 0) >= MAX_EK) return hata(`Bir ziyarete en fazla ${MAX_EK} dosya eklenebilir.`, 400);

  const yol = `${ziyaretId}/${crypto.randomUUID()}-${guvenliAd(dosya.name)}`;
  const yuk = await db.storage.from(KOVA).upload(yol, Buffer.from(await dosya.arrayBuffer()), {
    contentType: dosya.type || undefined,
    upsert: false,
  });
  if (yuk.error) return hata("Dosya depoya yazılamadı: " + yuk.error.message, 500);

  const { data: satir, error } = await db
    .from("firma_ziyaret_dosyalari")
    .insert({ ziyaret_id: ziyaretId, dosya_yolu: yol, dosya_adi: dosya.name.slice(0, 200), icerik_turu: dosya.type || null, boyut: dosya.size, yukleyen: email })
    .select("id, dosya_adi, icerik_turu, boyut, created_at")
    .single();
  if (error) {
    // Kayıt yazılamadıysa depoda yetim dosya bırakma.
    await db.storage.from(KOVA).remove([yol]);
    return hata("Dosya kaydedilemedi: " + error.message, 500);
  }
  return NextResponse.json({ dosya: satir });
}

async function bagliDosyalar(db: NonNullable<ReturnType<typeof adminClient>>, ziyaretId: string) {
  const { data, error } = await db
    .from("firma_ziyaret_dosyalari")
    .select("id, dosya_yolu, dosya_adi, icerik_turu, boyut, created_at")
    .eq("ziyaret_id", ziyaretId)
    .order("created_at", { ascending: true });
  return { data: (data || []) as any[], error };
}

export async function POST(req: Request) {
  const tip = req.headers.get("content-type") || "";
  if (tip.startsWith("multipart/form-data")) return yukle(req);

  let g: any;
  try {
    g = await req.json();
  } catch {
    return hata("Geçersiz istek.", 400);
  }
  const islem = String(g?.islem ?? "");

  if (islem === "liste") {
    // Ekleri, açılabilir 24 saatlik bağlantılarıyla döndürür.
    const k = await yetkiKontrol(false);
    if ("hata" in k) return k.hata;
    if (!UUID.test(String(g.ziyaret_id))) return hata("Geçersiz ziyaret.", 400);
    const { data, error } = await bagliDosyalar(k.db, g.ziyaret_id);
    if (error) return hata("Ekler alınamadı: " + error.message, 500);
    const cikti = [];
    for (const d of data) {
      const imza = await k.db.storage.from(KOVA).createSignedUrl(d.dosya_yolu, BAGLANTI_SN);
      cikti.push({ id: d.id, dosya_adi: d.dosya_adi, icerik_turu: d.icerik_turu, boyut: d.boyut, url: imza.data?.signedUrl || "" });
    }
    return NextResponse.json({ dosyalar: cikti });
  }

  if (islem === "icerik") {
    // Resim ekinin baytlarını (Word, mail ve paylaşım için) döndürür. Yalnız küçültülmüş resimler.
    const k = await yetkiKontrol(false);
    if ("hata" in k) return k.hata;
    if (!UUID.test(String(g.id))) return hata("Geçersiz dosya.", 400);
    const { data: d } = await k.db.from("firma_ziyaret_dosyalari").select("dosya_yolu, dosya_adi, icerik_turu, boyut").eq("id", g.id).maybeSingle();
    if (!d) return hata("Dosya bulunamadı.", 404);
    if (!/\.(jpe?g|png|webp|gif)$/i.test(d.dosya_adi)) return hata("Yalnız resimler alınabilir.", 415);
    if ((d.boyut ?? 0) > 2.5 * 1024 * 1024) return hata("Resim çok büyük.", 413);
    const ind = await k.db.storage.from(KOVA).download(d.dosya_yolu);
    if (ind.error || !ind.data) return hata("Dosya okunamadı.", 500);
    const buf = Buffer.from(await ind.data.arrayBuffer());
    return NextResponse.json({ tur: d.icerik_turu || "image/jpeg", base64: buf.toString("base64") });
  }

  if (islem === "sil") {
    // Tek eki depodan ve kayıttan siler.
    const k = await yetkiKontrol(true);
    if ("hata" in k) return k.hata;
    if (!UUID.test(String(g.id))) return hata("Geçersiz dosya.", 400);
    const { data: d } = await k.db.from("firma_ziyaret_dosyalari").select("id, dosya_yolu").eq("id", g.id).maybeSingle();
    if (!d) return NextResponse.json({ success: true });
    const sil = await k.db.storage.from(KOVA).remove([d.dosya_yolu]);
    if (sil.error) return hata("Dosya depodan silinemedi: " + sil.error.message, 500);
    const { error } = await k.db.from("firma_ziyaret_dosyalari").delete().eq("id", g.id);
    if (error) return hata("Kayıt silinemedi: " + error.message, 500);
    return NextResponse.json({ success: true });
  }

  if (islem === "ziyaret-sil") {
    // Ziyareti (taslak dahil) ve tüm eklerini, depodaki dosyalarla birlikte siler.
    const k = await yetkiKontrol(true);
    if ("hata" in k) return k.hata;
    if (!UUID.test(String(g.ziyaret_id))) return hata("Geçersiz ziyaret.", 400);
    const { data, error: e1 } = await bagliDosyalar(k.db, g.ziyaret_id);
    if (e1) return hata("Ekler okunamadı: " + e1.message, 500);
    if (data.length) {
      const sil = await k.db.storage.from(KOVA).remove(data.map((d) => d.dosya_yolu));
      if (sil.error) return hata("Dosyalar depodan silinemedi, ziyaret silinmedi: " + sil.error.message, 500);
    }
    // Depoda bu ziyarete ait kayıtsız kalmış dosya varsa onları da temizle.
    const kalan = await k.db.storage.from(KOVA).list(g.ziyaret_id, { limit: 1000 });
    const yetim = (kalan.data || []).map((f) => `${g.ziyaret_id}/${f.name}`);
    if (yetim.length) await k.db.storage.from(KOVA).remove(yetim);
    const { error } = await k.db.from("firma_ziyaretleri").delete().eq("id", g.ziyaret_id);
    if (error) return hata("Ziyaret silinemedi: " + error.message, 500);
    return NextResponse.json({ success: true });
  }

  return hata("Geçersiz işlem.", 400);
}
