// Toplantı sesi: tarayıcı sesi özel depoya yükler, Soniox süreli bağlantıdan okur, metin kaydedilince ses her iki yerden silinir.
// Servis anahtarı (SONIOX_API_KEY) yalnız sunucudadır, tarayıcıya gönderilmez.
import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";
import { adminClient } from "@/lib/supabase-admin";
import { kimlikGetir } from "@/lib/yetki-sunucu";
import { satirlaraCevir, type Satir } from "@/lib/toplanti-metin";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

const KOVA = "toplanti-sesleri";
const API = process.env.SONIOX_API_URL || "https://api.soniox.com";
const MODEL = process.env.SONIOX_MODEL || "stt-async-v6";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TUR: Record<string, string> = { "audio/webm": "webm", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/wav": "wav", "audio/x-wav": "wav", "audio/wave": "wav", "audio/ogg": "ogg", "audio/aac": "aac", "audio/flac": "flac", "audio/amr": "amr", "video/mp4": "mp4", "video/webm": "webm" };
type Parca = { yol?: string; kayma: number; durum: "yuklenecek" | "ceviriliyor" | "hazir" | "hata" | "silindi"; is?: string; satirlar?: Satir[]; hata?: string; zaman: string };

const hata = (error: string, status: number) => NextResponse.json({ error }, { status });

async function soniox(yol: string, init: RequestInit = {}) {
  const r = await fetch(API + "/v1" + yol, { ...init, headers: { Authorization: `Bearer ${process.env.SONIOX_API_KEY}`, ...(init.body ? { "Content-Type": "application/json" } : {}) }, cache: "no-store", signal: AbortSignal.timeout(45_000) });
  const j: any = r.status === 204 ? {} : await r.json().catch(() => ({}));
  return { ok: r.ok, status: r.status, j };
}
function servisHatasi(status: number, mesaj?: string) {
  if (status === 401) return "Ses servisi anahtarı geçersiz. Yönetici SONIOX_API_KEY değerini denetlesin.";
  if (status === 402) return "Ses servisi hesabında bakiye yok ya da harcama sınırı doldu.";
  if (status === 429) return "Ses servisi şu an dolu. Birkaç dakika sonra yeniden deneyin.";
  return "Ses servisi hatası: " + (mesaj || status);
}

export async function POST(req: Request) {
  const session: any = await getServerSession(authOptions);
  const email = String(session?.user?.email ?? "").trim().toLowerCase();
  if (!email) return hata("Oturum bulunamadı. Lütfen yeniden giriş yapın.", 401);
  const kimlik = await kimlikGetir(email);
  if (!kimlik?.yetkiler.has("karar_yaz")) return hata("Bu işlem için yetkiniz yok.", 403);
  const db = adminClient();
  if (!db) return hata("Sunucu anahtarı tanımlı değil.", 503);
  let g: any;
  try { g = await req.json(); } catch { return hata("Geçersiz istek.", 400); }
  if (!UUID.test(String(g?.id))) return hata("Geçersiz kayıt.", 400);
  const { data: kayit, error: e0 } = await db.from("toplanti_kayitlari").select("id, onay_alindi, parcalar").eq("id", g.id).maybeSingle();
  if (e0) return hata("Kayıt okunamadı: " + e0.message, 500);
  if (!kayit) return hata("Toplantı kaydı bulunamadı.", 404);
  // Satır tarayıcıdan da yazılabildiği için yer ve iş numarası denetlenir: yalnız bu kaydın kendi sesine dokunulur.
  const suz = (kid: string, l: unknown): Parca[] => (Array.isArray(l) ? l : []).map((p: any) => ({ ...p, yol: typeof p?.yol === "string" && p.yol.startsWith(kid + "/") && !p.yol.includes("..") ? p.yol : undefined, is: UUID.test(String(p?.is)) ? p.is : undefined }));
  const parcalar = suz(kayit.id, kayit.parcalar);
  const yaz = async () => (await db.from("toplanti_kayitlari").update({ parcalar }).eq("id", kayit.id)).error;
  const temizle = async (p: Parca) => {
    if (p.is) { const s = await soniox("/transcriptions/" + p.is, { method: "DELETE" }).catch(() => null); if (s?.ok || s?.status === 404) delete p.is; }
    if (p.yol) { const s = await db.storage.from(KOVA).remove([p.yol]); if (!s.error) delete p.yol; }
    return !p.is && !p.yol;
  };

  if (g.islem === "sil") {
    for (const p of parcalar) if (!(await temizle(p))) { await yaz(); return hata("Ses henüz silinemedi, kayıt duruyor. Birkaç dakika sonra yeniden deneyin.", 409); }
    const { error } = await db.from("toplanti_kayitlari").delete().eq("id", kayit.id);
    return error ? hata("Kayıt silinemedi: " + error.message, 500) : NextResponse.json({ ok: true });
  }
  if (g.islem === "sifirla") {
    // Kayda yeni ses gelince önceki sesin izi silinir.
    for (const p of parcalar) if (!(await temizle(p))) { await yaz(); return hata("Önceki ses henüz silinemedi. Birkaç dakika sonra yeniden deneyin.", 409); }
    parcalar.length = 0; const e = await yaz();
    return e ? hata("Kayıt yazılamadı: " + e.message, 500) : NextResponse.json({ ok: true });
  }
  if (!process.env.SONIOX_API_KEY) return hata("Ses servisi henüz bağlanmamış (SONIOX_API_KEY tanımlı değil).", 503);
  if (!kayit.onay_alindi) return hata("Katılanların onayı işaretlenmeden ses gönderilemez.", 400);
  const i = Number(g.parca);
  if (!Number.isInteger(i) || i < 0 || i > 19) return hata("Geçersiz ses parçası.", 400);

  if (g.islem === "yukle") {
    const tur = String(g.tur || "").split(";")[0].toLowerCase();
    if (!TUR[tur]) return hata("Bu ses türü desteklenmiyor. MP3, M4A, WAV, OGG veya WEBM yükleyin.", 415);
    if (parcalar[i]) await temizle(parcalar[i]);
    // Yarım bırakılmış toplantıların sesi depoda kalmasın: 24 saati geçenler silinir.
    const { data: eskiler } = await db.from("toplanti_kayitlari").select("id, parcalar").neq("id", kayit.id).order("created_at", { ascending: false }).limit(60);
    for (const k of eskiler || []) {
      const l = suz(k.id, k.parcalar), bayat = l.filter((x) => x.yol && Date.now() - Date.parse(x.zaman) > 86_400_000);
      if (!bayat.length) continue;
      for (const x of bayat) if ((await temizle(x)) && x.durum !== "hazir") x.durum = "silindi";
      await db.from("toplanti_kayitlari").update({ parcalar: l }).eq("id", k.id);
    }
    const yol = `${kayit.id}/${i + 1}-${crypto.randomUUID()}.${TUR[tur]}`;
    const u = await db.storage.from(KOVA).createSignedUploadUrl(yol);
    if (u.error) return hata("Yükleme yeri açılamadı: " + u.error.message, 500);
    while (parcalar.length < i) parcalar.push({ kayma: 0, durum: "yuklenecek", zaman: new Date().toISOString() });
    parcalar[i] = { yol, kayma: Math.max(0, Number(g.kayma) || 0), durum: "yuklenecek", zaman: new Date().toISOString() };
    const e = await yaz();
    return e ? hata("Kayıt yazılamadı: " + e.message, 500) : NextResponse.json({ adres: u.data.signedUrl });
  }

  const p = parcalar[i];
  if (!p) return hata("Ses parçası bulunamadı.", 404);

  if (g.islem === "cevir") {
    if (p.durum === "ceviriliyor" || p.durum === "hazir") return NextResponse.json({ durum: p.durum });
    if (!p.yol) return hata("Ses yüklenmemiş.", 400);
    const s = await db.storage.from(KOVA).createSignedUrl(p.yol, 6 * 3600);
    if (s.error) return hata("Yüklenen ses bulunamadı: " + s.error.message, 404);
    const terimler = (Array.isArray(g.terimler) ? g.terimler : []).map((x: unknown) => String(x).trim().slice(0, 80)).filter(Boolean).slice(0, 200);
    const r = await soniox("/transcriptions", { method: "POST", body: JSON.stringify({ model: MODEL, audio_url: s.data.signedUrl, language_hints: ["tr"], enable_speaker_diarization: true, context: { general: [{ key: "Konu", value: "Treyler üretimi yapan bir firmada toplantı" }], terms: terimler } }) });
    if (!r.ok) return hata(servisHatasi(r.status, r.j?.message), 502);
    p.is = r.j.id; p.durum = "ceviriliyor"; delete p.hata;
    const e = await yaz();
    if (e) { await temizle(p); return hata("Kayıt yazılamadı: " + e.message, 500); }
    return NextResponse.json({ durum: p.durum });
  }

  if (g.islem === "durum") {
    if (p.durum === "hazir") { if (p.is || p.yol) { await temizle(p); await yaz(); } return NextResponse.json({ durum: "hazir", satirlar: p.satirlar || [], sesSilindi: !p.is && !p.yol }); }
    if (p.durum !== "ceviriliyor" || !p.is) return NextResponse.json({ durum: p.durum, hata: p.hata });
    const r = await soniox("/transcriptions/" + p.is);
    if (!r.ok) return hata(servisHatasi(r.status, r.j?.message), 502);
    if (r.j.status === "error" || r.j.status === "failed") {
      p.durum = "hata"; p.hata = servisHatasi(0, r.j.error_message); await temizle(p); await yaz();
      return NextResponse.json({ durum: "hata", hata: p.hata });
    }
    if (r.j.status !== "completed") return NextResponse.json({ durum: "ceviriliyor" });
    const m = await soniox(`/transcriptions/${p.is}/transcript`);
    if (!m.ok) return hata(servisHatasi(m.status, m.j?.message), 502);
    // Önce metin kaydedilir, ses ancak ondan sonra silinir.
    p.satirlar = satirlaraCevir(m.j.tokens || [], i + 1, p.kayma); p.durum = "hazir";
    const e = await yaz();
    if (e) return hata("Metin kaydedilemedi: " + e.message, 500);
    const silindi = await temizle(p); await yaz();
    return NextResponse.json({ durum: "hazir", satirlar: p.satirlar, sesSilindi: silindi });
  }
  return hata("Geçersiz işlem.", 400);
}
