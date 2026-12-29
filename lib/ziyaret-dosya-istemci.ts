// Tarayıcı tarafı: ek yükleme (fotoğraflar önce küçültülür), listeleme, silme.
export type Ek = { id: string; dosya_adi: string; icerik_turu?: string | null; boyut?: number | null; url?: string };

const RESIM = /^image\/(jpeg|png|webp|gif)$/;

export function resimMi(e: { icerik_turu?: string | null; dosya_adi: string }) {
  return /^image\//.test(e.icerik_turu || "") || /\.(jpe?g|png|webp|gif)$/i.test(e.dosya_adi);
}

/** Fotoğrafı en uzun kenarı 1600 px olacak şekilde JPEG'e küçültür (4 MB sınırı ve depo kotası için). */
export async function resmiKucult(f: File): Promise<File> {
  if (!RESIM.test(f.type) || f.type === "image/gif") return f;
  try {
    const bmp = await createImageBitmap(f);
    const oran = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
    const w = Math.round(bmp.width * oran);
    const h = Math.round(bmp.height * oran);
    const cv = document.createElement("canvas");
    cv.width = w;
    cv.height = h;
    const ctx = cv.getContext("2d");
    if (!ctx) return f;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(bmp, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, "image/jpeg", 0.8));
    if (!blob || blob.size >= f.size) return f.size > 4 * 1024 * 1024 && blob ? new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" }) : f;
    return new File([blob], f.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return f;
  }
}

async function json(r: Response) {
  try {
    return await r.json();
  } catch {
    return {};
  }
}

export async function ekYukle(ziyaretId: string, dosya: File): Promise<{ ek?: Ek; hata?: string }> {
  const f = await resmiKucult(dosya);
  const fd = new FormData();
  fd.append("ziyaret_id", ziyaretId);
  fd.append("file", f);
  const r = await fetch("/api/ziyaret-dosya", { method: "POST", body: fd });
  const j: any = await json(r);
  if (!r.ok) return { hata: j.error || (r.status === 413 ? "Dosya çok büyük (en fazla 4 MB)." : "Yüklenemedi.") };
  return { ek: j.dosya as Ek };
}

export async function ekleriGetir(ziyaretId: string): Promise<Ek[]> {
  const r = await fetch("/api/ziyaret-dosya", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ islem: "liste", ziyaret_id: ziyaretId }),
  });
  const j: any = await json(r);
  return r.ok ? (j.dosyalar as Ek[]) : [];
}

export async function ekSil(id: string): Promise<string> {
  const r = await fetch("/api/ziyaret-dosya", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ islem: "sil", id }),
  });
  return r.ok ? "" : ((await json(r)) as any).error || "Silinemedi.";
}

/** Ziyareti ve eklerini (depodaki dosyalarla birlikte) siler. */
export async function ziyaretiSil(ziyaretId: string): Promise<string> {
  const r = await fetch("/api/ziyaret-dosya", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ islem: "ziyaret-sil", ziyaret_id: ziyaretId }),
  });
  return r.ok ? "" : ((await json(r)) as any).error || "Silinemedi.";
}

/** Resim ekinin baytları (sunucudan; tarayıcı bağlantı kısıtlarına takılmaz). */
export async function ekIcerik(id: string): Promise<{ tur: string; base64: string } | null> {
  try {
    const r = await fetch("/api/ziyaret-dosya", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ islem: "icerik", id }),
    });
    if (!r.ok) return null;
    const j: any = await json(r);
    return j.base64 ? { tur: j.tur || "image/jpeg", base64: j.base64 } : null;
  } catch {
    return null;
  }
}

function base64Blob(b64: string, tur: string): Blob {
  const ikili = atob(b64);
  const dizi = new Uint8Array(ikili.length);
  for (let i = 0; i < ikili.length; i++) dizi[i] = ikili.charCodeAt(i);
  return new Blob([dizi], { type: tur });
}

/** Resmi en uzun kenarı maxKenar olacak şekilde yeniden JPEG'ler (mail ve paylaşım için küçük boyut). */
export async function resimKucult(b64: string, tur: string, maxKenar: number, kalite: number): Promise<{ base64: string; bytes: number; blob: Blob }> {
  const kaynak = base64Blob(b64, tur);
  try {
    const bmp = await createImageBitmap(kaynak);
    const oran = Math.min(1, maxKenar / Math.max(bmp.width, bmp.height));
    const cv = document.createElement("canvas");
    cv.width = Math.round(bmp.width * oran);
    cv.height = Math.round(bmp.height * oran);
    const ctx = cv.getContext("2d");
    if (!ctx) throw new Error("canvas");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.drawImage(bmp, 0, 0, cv.width, cv.height);
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, "image/jpeg", kalite));
    if (!blob) throw new Error("blob");
    const buf = new Uint8Array(await blob.arrayBuffer());
    let s = "";
    for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    return { base64: btoa(s), bytes: blob.size, blob };
  } catch {
    return { base64: b64, bytes: Math.round((b64.length * 3) / 4), blob: kaynak };
  }
}
