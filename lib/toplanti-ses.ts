// Tarayıcı tarafı: kaydı bilgisayarda parça parça saklar (sayfa kapansa da kaybolmaz), sunucuya yükler, metni bekler.
import type { ComponentType } from "react";
import type { Satir } from "./toplanti-metin";

export type SesParcasi = { ses: Blob; sure: number };
export type Cevrim = { id: string; parcalar: SesParcasi[]; terimler: string[]; durum: (m: string) => void };
/** Yalnız deneme sürümünde doludur (gelistirme/shim/toplanti-ses.tsx). */
export const DenemePaneli: ComponentType<{ ornek: (s: Satir[], adlar: Record<string, string>) => void }> | null = null;

const bekle = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function iste(govde: Record<string, unknown>) {
  const r = await fetch("/api/toplanti-ses", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(govde) });
  const j: any = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || "Sunucuya ulaşılamadı (" + r.status + ").");
  return j;
}

function yukle(adres: string, ses: Blob, ilerle: (y: number) => void) {
  return new Promise<void>((tamam, ret) => {
    const x = new XMLHttpRequest(), f = new FormData();
    f.append("cacheControl", "3600"); f.append("", ses);
    x.open("PUT", adres); x.upload.onprogress = (e) => e.lengthComputable && ilerle(Math.round((e.loaded / e.total) * 100));
    x.onload = () => (x.status < 300 ? tamam() : ret(new Error("Ses yüklenemedi (" + x.status + ").")));
    x.onerror = () => ret(new Error("Ses yüklenemedi. İnternet bağlantısını denetleyip yeniden deneyin."));
    x.send(f);
  });
}

/** Bütün parçaları sırayla çevirir. Yarıda kalırsa yeniden çağrılınca biten parçalar tekrar ücretlendirilmez. */
export async function metneCevir({ id, parcalar, terimler, durum }: Cevrim): Promise<{ satirlar: Satir[]; uyari?: string }> {
  const satirlar: Satir[] = []; let kayma = 0, uyari = "";
  for (let i = 0; i < parcalar.length; i++) {
    const ad = parcalar.length > 1 ? `Bölüm ${i + 1}/${parcalar.length}: ` : "", p = parcalar[i];
    let s: any = await iste({ islem: "durum", id, parca: i }).catch(() => ({}));
    if (s.durum !== "hazir" && s.durum !== "ceviriliyor") {
      durum(ad + "ses yükleniyor");
      const y = await iste({ islem: "yukle", id, parca: i, tur: p.ses.type, kayma });
      await yukle(y.adres, p.ses, (n) => durum(`${ad}ses yükleniyor, %${n}`));
      await iste({ islem: "cevir", id, parca: i, terimler });
    }
    const bas = Date.now(); let kopuk = 0;
    while (s.durum !== "hazir") {
      if (Date.now() - bas > 3_600_000) throw new Error("Çeviri bir saatte bitmedi. Metne çevir düğmesine yeniden basın, kaldığı yerden sürer.");
      durum(ad + "konuşma yazıya çevriliyor"); await bekle(4000);
      try { s = await iste({ islem: "durum", id, parca: i }); kopuk = 0; } catch (e) { if (++kopuk > 5) throw e; continue; }
      if (s.durum === "hata" || s.durum === "silindi") throw new Error(s.hata || "Ses çevrilemedi.");
    }
    if (!s.sesSilindi) uyari = "Ses sunucudan hemen silinemedi. En geç bir sonraki toplantı yüklemesinde yeniden denenir.";
    satirlar.push(...s.satirlar); kayma += p.sure;
  }
  return { satirlar, uyari };
}

/** Kaydı, sunucudaki sesle birlikte siler. */
export async function toplantiSil(id: string) { await iste({ islem: "sil", id }); }
/** Kayda yeni ses alınmadan önce sunucudaki eski ses ve ara metin silinir. */
export async function sesiSifirla(id: string) { await iste({ islem: "sifirla", id }); }
