// Veritabanı proxy'si: tarayıcı doğrudan Supabase'e bağlanmaz, tüm sorgular buradan geçer.
// Oturum ve rol sunucuda doğrulanır; sunucu anahtarı tarayıcıya hiçbir zaman gönderilmez.
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { adminClient } from "@/lib/supabase-admin";
import { kimlikGetir } from "@/lib/yetki-sunucu";
import { dogrula, DENETIMLI_TABLOLAR, type Cagri } from "@/lib/db-izin";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function hata(mesaj: string, status: number, kod: string) {
  return NextResponse.json(
    { data: null, error: { message: mesaj, details: null, hint: null, code: kod }, count: null, status },
    { status },
  );
}

const PARCA = 1000, EN_COK = 5000;
/** Veritabanı bir sorguda en çok 1000 satır verir. Daha geniş aralık istenirse parçalar burada birleştirilir (istek başına en çok 5000 satır). */
async function genisOku(eylem: string, cagrilar: Cagri[], sorgu: (aralik?: [number, number]) => any) {
  const araliklar = cagrilar.filter((c) => c[0] === "range"), [bas, son] = (araliklar[0]?.[1] ?? []).map(Number);
  if (eylem !== "select" || araliklar.length !== 1 || !(son - bas >= PARCA)) return sorgu();
  const hepsi: any[] = [], bitis = Math.min(son, bas + EN_COK - 1);
  for (let b = bas; b <= bitis; b += PARCA) {
    const r = await sorgu([b, Math.min(b + PARCA - 1, bitis)]);
    if (r.error || !Array.isArray(r.data)) return r;
    hepsi.push(...r.data);
    if (r.data.length < PARCA) break;
  }
  return { data: hepsi, error: null, count: null, status: 200 };
}

export async function POST(req: Request) {
  const session: any = await getServerSession(authOptions);
  const email = String(session?.user?.email ?? "").trim().toLowerCase();
  if (!email) return hata("Oturum bulunamadı. Lütfen yeniden giriş yapın.", 401, "401");

  const db = adminClient();
  if (!db) return hata("Sunucu anahtarı tanımlı değil.", 503, "503");

  let govde: any;
  try {
    govde = await req.json();
  } catch {
    return hata("Geçersiz istek", 400, "400");
  }

  const kimlik = await kimlikGetir(email);
  if (!kimlik) return hata("Hesabınız pasif veya tanımlı değil.", 403, "403");

  const sonuc = dogrula(kimlik.yetkiler, govde?.table, govde?.calls);
  if (typeof sonuc === "string") return hata(sonuc, 403, "403");

  const cagrilar = govde.calls as Cagri[];

  // Değişiklik geçmişinde "kim yaptı" bilgisi için: yazma işleminden hemen önce işlemi yapan kullanıcı not edilir.
  if (sonuc.eylem !== "select" && DENETIMLI_TABLOLAR.includes(sonuc.tablo)) {
    try {
      await db.from("son_islem_kullanici").upsert({ id: 1, kullanici: email, zaman: new Date().toISOString() });
    } catch {
      /* geçmiş kaydı asıl işlemi engellemez */
    }
  }
  const sorgu = (aralik?: [number, number]) => {
    let q: any = db.from(sonuc.tablo);
    for (let i = 0; i < cagrilar.length; i++) {
      const [ad, arg] = cagrilar[i];
      q = ad === "range" && aralik ? q.range(...aralik) : q[ad](...arg);
      // Yönetici olmayan kullanıcı profil tablosunda yalnız kendi satırını görür.
      if (i === 0 && sonuc.kendiSatiri) q = q.eq("email", email);
    }
    return q;
  };

  try {
    const r: any = await genisOku(sonuc.eylem, cagrilar, sorgu);
    return NextResponse.json({
      data: r.data ?? null,
      error: r.error
        ? { message: r.error.message, details: r.error.details ?? null, hint: r.error.hint ?? null, code: r.error.code ?? null }
        : null,
      count: r.count ?? null,
      status: r.status ?? 200,
    });
  } catch (e: any) {
    return hata(String(e?.message ?? e), 500, "500");
  }
}
