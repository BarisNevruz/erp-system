import { getServerSession } from "next-auth";
import { NextResponse } from "next/server";
import { authOptions } from "@/lib/auth-options";
import { adminClient } from "@/lib/supabase-admin";
import { profilGetir } from "@/lib/giris";
import { sifreDogrula, sifreHashle, sifreKontrol } from "@/lib/sifre";

// POST { email?, yeniSifre, eskiSifre? }
// - Yönetici herhangi bir aktif kullanıcının şifresini belirleyebilir.
// - Diğer kullanıcılar yalnızca kendi şifresini, eski şifresini bilerek değiştirebilir.
export async function POST(req: Request) {
  const session: any = await getServerSession(authOptions);
  const benim = String(session?.user?.email ?? "").trim().toLowerCase();
  if (!benim) return NextResponse.json({ hata: "Giriş yapmanız gerekiyor." }, { status: 401 });

  const db = adminClient();
  if (!db) {
    return NextResponse.json(
      { hata: "Sunucu anahtarı (SUPABASE_SERVICE_ROLE_KEY) tanımlı değil. Vercel ayarlarına eklenmesi gerekiyor." },
      { status: 503 }
    );
  }

  let govde: any;
  try {
    govde = await req.json();
  } catch {
    return NextResponse.json({ hata: "Geçersiz istek." }, { status: 400 });
  }

  const hedef = String(govde?.email ?? benim).trim().toLowerCase();
  const yeni = String(govde?.yeniSifre ?? "");
  const eski = String(govde?.eskiSifre ?? "");

  const ben = await profilGetir(benim);
  const yonetici = !!ben && ben.active && ben.role === "Yönetici";
  const kendi = hedef === benim;

  if (!yonetici && !kendi) {
    return NextResponse.json({ hata: "Bu işlem için yetkiniz yok." }, { status: 403 });
  }

  const gecersiz = sifreKontrol(yeni);
  if (gecersiz) return NextResponse.json({ hata: gecersiz }, { status: 400 });

  const hedefProfil = await profilGetir(hedef);
  if (!hedefProfil || !hedefProfil.active) {
    return NextResponse.json({ hata: "Kullanıcı bulunamadı ya da pasif." }, { status: 404 });
  }

  // Yönetici olmayan kişi (ya da yönetici kendi şifresini değiştiriyorsa ve zaten şifresi varsa) eski şifreyi doğrular.
  const { data: mevcut } = await db.from("kullanici_sifreleri").select("sifre_hash").eq("email", hedef).maybeSingle();
  if (kendi && !yonetici) {
    if (!mevcut || !(await sifreDogrula(eski, mevcut.sifre_hash))) {
      return NextResponse.json({ hata: "Eski şifre doğru değil." }, { status: 400 });
    }
  }

  const hash = await sifreHashle(yeni);
  const { error } = await db
    .from("kullanici_sifreleri")
    .upsert({ email: hedef, sifre_hash: hash, hatali_deneme: 0, kilit_bitis: null, guncelleme: new Date().toISOString() });
  if (error) return NextResponse.json({ hata: "Şifre kaydedilemedi." }, { status: 500 });

  return NextResponse.json({ tamam: true });
}
